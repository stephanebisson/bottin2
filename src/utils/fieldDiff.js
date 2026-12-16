// What changed between two versions of a document, as field paths, so a write updates only
// those fields: two people changing different fields at the same moment never overwrite each other.
// functions/events.js has the same walk for the history trigger: keep the two in step.

// Maps are walked into; anything else (string, number, array, Date, Timestamp) is a single value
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

export function sameValue (a, b) {
  const aMillis = millis(a)
  const bMillis = millis(b)
  if (aMillis !== null || bMillis !== null) {
    return aMillis === bMillis
  }
  return JSON.stringify(a) === JSON.stringify(b)
}

/**
 * @param {object} before
 * @param {object} after
 * @returns {Array<{path: string[], value: *, deleted: boolean}>} one entry per changed field;
 *   a map that appears or disappears whole is one entry, never walked into
 */
export function diffFields (before = {}, after = {}, prefix = []) {
  const changes = []
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])
  for (const key of keys) {
    const path = [...prefix, key]
    const inBefore = before != null && Object.hasOwn(before, key) && before[key] !== undefined
    const inAfter = after != null && Object.hasOwn(after, key) && after[key] !== undefined
    if (!inAfter) {
      if (inBefore) {
        changes.push({ path, value: undefined, deleted: true })
      }
      continue
    }
    if (inBefore && isPlainObject(before[key]) && isPlainObject(after[key])) {
      changes.push(...diffFields(before[key], after[key], path))
      continue
    }
    if (!inBefore || !sameValue(before[key], after[key])) {
      changes.push({ path, value: after[key], deleted: false })
    }
  }
  return changes
}
