const { FieldValue, getFirestore } = require('firebase-admin/firestore')
const { onDocumentWrittenWithAuthContext } = require('firebase-functions/v2/firestore')
const { FUNCTIONS_REGION } = require('./config')

// Written with every change, or derived: not worth a history line
const IGNORED_FIELDS = new Set(['createdBy', 'updatedBy', 'createdAt', 'updatedAt', 'schoolYear'])

function isPlainObject (value) {
  return value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype
}

function millis (value) {
  if (value instanceof Date) {
    return value.getTime()
  }
  if (value && typeof value.toMillis === 'function') {
    return value.toMillis()
  }
  return null
}

function sameValue (a, b) {
  const aMillis = millis(a)
  const bMillis = millis(b)
  if (aMillis !== null || bMillis !== null) {
    return aMillis === bMillis
  }
  return JSON.stringify(a) === JSON.stringify(b)
}

/**
 * The fields that changed between two versions of an event, walking into maps.
 * Same walk as src/utils/fieldDiff.js: keep the two in step.
 *
 * @returns {Array<{path: string[], before: *, after: *}>} null where a field is absent
 */
function eventChanges (before = {}, after = {}, prefix = []) {
  const changes = []
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])
  for (const key of keys) {
    if (prefix.length === 0 && IGNORED_FIELDS.has(key)) {
      continue
    }
    const path = [...prefix, key]
    const old = before?.[key] ?? null
    const value = after?.[key] ?? null
    if (isPlainObject(old) && isPlainObject(value)) {
      changes.push(...eventChanges(old, value, path))
    } else if (!sameValue(old, value)) {
      changes.push({ path, before: old, after: value })
    }
  }
  return changes
}

/**
 * Record who changed what on each event, in /events/{id}/history. The signed-in user comes
 * from the server, so it can't be faked; the name is the one the writer sent with the change.
 * Deleting an event (admins only) deletes its history with it.
 */
exports.recordEventHistory = onDocumentWrittenWithAuthContext({
  region: FUNCTIONS_REGION,
  document: 'events/{eventId}',
}, async event => {
  const before = event.data.before.exists ? event.data.before.data() : null
  const after = event.data.after.exists ? event.data.after.data() : null
  const historyRef = getFirestore().collection('events').doc(event.params.eventId).collection('history')
  if (!after) {
    await getFirestore().recursiveDelete(historyRef)
    return
  }

  const changes = before ? eventChanges(before, after) : []
  if (before && changes.length === 0) {
    return
  }

  const uid = event.authType === 'system' ? null : event.authId ?? null
  const writer = after.updatedBy ?? {}
  // The emulator gives a made-up user, so there the writer's word is taken
  const trusted = !!writer.uid && (writer.uid === uid || process.env.FUNCTIONS_EMULATOR === 'true')
  await historyRef.add({
    at: FieldValue.serverTimestamp(),
    action: before ? 'updated' : 'created',
    by: {
      uid,
      authType: event.authType ?? null,
      // Trusted only when it matches the server's user
      name: trusted ? writer.name ?? null : null,
      type: trusted ? writer.type ?? null : null,
      id: trusted ? writer.id ?? null : null,
    },
    changes,
  })
})

exports.eventChanges = eventChanges
