import { computed } from 'vue'
import { getEventType } from '@/config/eventTypes'
import { useAuthStore } from '@/stores/auth'
import { useFirebaseDataStore } from '@/stores/firebaseData'

/**
 * Changes to calendar events by the signed-in user. Each write names who made it
 * (the rules check it is the signed-in user), then reloads the calendar.
 */
export function useEventActions () {
  const authStore = useAuthStore()
  const firebaseStore = useFirebaseDataStore()
  const repository = firebaseStore.eventRepository

  const actor = () => {
    const parent = firebaseStore.currentParent
    let type = 'staff'
    if (authStore.isAdmin) {
      type = 'admin'
    } else if (parent) {
      type = 'parent'
    }
    return {
      uid: authStore.user.uid,
      type,
      id: parent?.id ?? null,
      name: parent?.fullName || authStore.user.displayName || authStore.user.email,
    }
  }

  // Who "me" is on an event (✕ and sign-ups): the parent record, or the account for users who have none
  const dismissKey = computed(() => firebaseStore.currentParent?.id ?? authStore.user?.uid ?? null)

  // The signed-in parent's children, youngest grade first
  const myChildren = computed(() => {
    const id = firebaseStore.currentParent?.id
    if (!id) {
      return []
    }
    return firebaseStore.studentsDTO
      .filter(s => s.parent1_id === id || s.parent2_id === id)
      .toSorted((a, b) => (a.level ?? 0) - (b.level ?? 0))
  })

  // Admin-only types are edited by admins; a type this version doesn't know, by no one
  const canEdit = event => {
    const type = getEventType(event.type)
    return !!type && (!type.adminOnly || authStore.isAdmin)
  }

  // An event created by mistake: deleted by its creator or an admin (admin-only types, by admins only)
  const canDelete = event => authStore.isAdmin
    || (!!event.createdBy?.uid && event.createdBy.uid === authStore.user?.uid && !getEventType(event.type)?.adminOnly)

  // The events created with this one that the user may delete
  const seriesOf = event => (event.seriesId
    ? firebaseStore.eventsDTO.filter(other => other.seriesId === event.seriesId && canDelete(other))
    : [])

  const refresh = () => firebaseStore.refreshEventsDTO()

  return {
    actor,
    dismissKey,
    myChildren,
    canEdit,
    canDelete,
    seriesOf,
    async create (event) {
      const id = await repository.create(event, actor())
      await refresh()
      return id
    },
    // Several events made together share a series id; returns the first one's id
    async createMany (events) {
      const seriesId = events.length > 1 ? `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}` : null
      const ids = await repository.createMany(events.map(event => event.withUpdates({ seriesId })), actor())
      await refresh()
      return ids[0]
    },
    async save (before, after) {
      await repository.update(before, after, actor())
      await refresh()
    },
    async setResponse (event, studentId, option) {
      await repository.setResponse(event.id, studentId, option, actor())
      await refresh()
    },
    // Signs the signed-in user up for a need, or withdraws them; never anyone else
    async volunteer (event, needId) {
      const me = actor()
      const who = { type: firebaseStore.currentParent ? 'parent' : 'user', id: dismissKey.value, name: me.name }
      await repository.setCommitment(event.id, needId, dismissKey.value, { who, quantity: 1, addedBy: me, at: new Date() }, me)
      await refresh()
    },
    async withdraw (event, needId) {
      await repository.setCommitment(event.id, needId, dismissKey.value, null, actor())
      await refresh()
    },
    async dismiss (event, itemKey) {
      await repository.dismiss(event.id, dismissKey.value, itemKey, actor())
      await refresh()
    },
    async remove (event) {
      await repository.delete(event.id)
      await refresh()
    },
    async removeSeries (event) {
      await repository.deleteMany(seriesOf(event).map(other => other.id))
      await refresh()
    },
  }
}
