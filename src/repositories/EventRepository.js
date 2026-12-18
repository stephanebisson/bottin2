import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  FieldPath,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { EventDTO } from '@/dto/EventDTO.js'
import { db } from '@/firebase'
import { diffFields } from '@/utils/fieldDiff'

/**
 * Event Repository: /events and their /history.
 *
 * Updates write only the fields that changed, as field paths, never the whole document:
 * two people answering at the same moment don't overwrite each other, and an older app
 * version never erases fields it doesn't know. The history is written by a function.
 *
 * `actor` is who makes the change: { uid, type: 'parent' | 'staff' | 'admin', id, name };
 * the rules require actor.uid to be the signed-in user.
 */
export class EventRepository {
  constructor () {
    this.collectionRef = collection(db, this.collectionName)
  }

  async getBySchoolYear (schoolYear) {
    try {
      const snapshot = await getDocs(query(this.collectionRef, where('schoolYear', '==', schoolYear)))
      return EventDTO.fromFirestoreSnapshot(snapshot)
        .toSorted((a, b) => a.startDate.localeCompare(b.startDate))
    } catch (error) {
      console.error('EventRepository: Error loading events:', error)
      throw new Error(`Failed to load events: ${error.message}`, { cause: error })
    }
  }

  /**
   * @returns {Promise<string>} the new event's id
   */
  async create (eventDTO, actor) {
    this.checkValid(eventDTO)
    try {
      const docRef = await addDoc(this.collectionRef, {
        ...eventDTO.toFirestore(),
        createdBy: actor,
        updatedBy: actor,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
      return docRef.id
    } catch (error) {
      console.error('EventRepository: Error creating event:', error)
      throw new Error(`Failed to create event: ${error.message}`, { cause: error })
    }
  }

  /**
   * Save the fields that differ between two versions of an event
   * @returns {Promise<number>} how many fields changed
   */
  async update (before, after, actor) {
    this.checkValid(after)
    const changes = diffFields(before.toFirestore(), after.toFirestore())
    await this.writeChanges(before.id, changes, actor)
    return changes.length
  }

  // A child's answer: an option id or NOT_GOING; null removes it
  async setResponse (eventId, studentId, option, actor) {
    const path = ['attendance', 'responses', studentId]
    await this.writeChanges(eventId, [option
      ? { path, value: { option, by: actor, at: new Date() }, deleted: false }
      : { path, deleted: true }], actor)
  }

  // Signs someone up for a need ({ who, quantity, addedBy, at }), or with null withdraws them
  async setCommitment (eventId, needId, whoKey, commitment, actor) {
    const path = ['needs', needId, 'commitments', whoKey]
    await this.writeChanges(eventId, [commitment
      ? { path, value: commitment, deleted: false }
      : { path, deleted: true }], actor)
  }

  // ✕ on a home card item
  async dismiss (eventId, parentId, itemKey, actor) {
    await this.writeChanges(eventId, [{ path: ['dismissed', parentId, itemKey], value: new Date(), deleted: false }], actor)
  }

  async writeChanges (eventId, changes, actor) {
    if (changes.length === 0) {
      return
    }
    const fieldsAndValues = changes.flatMap(({ path, value, deleted }) =>
      [new FieldPath(...path), deleted ? deleteField() : value])
    try {
      await updateDoc(doc(db, this.collectionName, eventId),
        ...fieldsAndValues, 'updatedBy', actor, 'updatedAt', serverTimestamp())
    } catch (error) {
      console.error(`EventRepository: Error updating event ${eventId}:`, error)
      throw new Error(`Failed to update event: ${error.message}`, { cause: error })
    }
  }

  // Admins only; everyone else cancels
  async delete (id) {
    try {
      await deleteDoc(doc(db, this.collectionName, id))
    } catch (error) {
      console.error(`EventRepository: Error deleting event ${id}:`, error)
      throw new Error(`Failed to delete event: ${error.message}`, { cause: error })
    }
  }

  // Several events at once (a series, a day's ateliers), all or none; returns their ids
  async createMany (eventDTOs, actor) {
    for (const eventDTO of eventDTOs) {
      this.checkValid(eventDTO)
    }
    // From db itself: this repository sits in a reactive store, and a batch refuses references built from its proxied collectionRef
    const refs = eventDTOs.map(() => doc(collection(db, this.collectionName)))
    await this.commitInBatches(refs.map((ref, index) => batch => batch.set(ref, {
      ...eventDTOs[index].toFirestore(),
      createdBy: actor,
      updatedBy: actor,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })), 'creating events')
    return refs.map(ref => ref.id)
  }

  // A whole series created by mistake
  async deleteMany (ids) {
    await this.commitInBatches(ids.map(id => batch => batch.delete(doc(db, this.collectionName, id))), 'deleting events')
  }

  // A Firestore batch takes at most 500 writes
  async commitInBatches (writes, what) {
    try {
      for (let start = 0; start < writes.length; start += 400) {
        const batch = writeBatch(db)
        for (const write of writes.slice(start, start + 400)) {
          write(batch)
        }
        await batch.commit()
      }
    } catch (error) {
      console.error(`EventRepository: Error ${what}:`, error)
      throw new Error(`Failed ${what}: ${error.message}`, { cause: error })
    }
  }

  // Newest first
  async getHistory (eventId, max = 100) {
    try {
      const snapshot = await getDocs(query(
        collection(db, this.collectionName, eventId, 'history'),
        orderBy('at', 'desc'),
        limit(max),
      ))
      return snapshot.docs.map(entry => ({ id: entry.id, ...entry.data() }))
    } catch (error) {
      console.error(`EventRepository: Error loading history of event ${eventId}:`, error)
      throw new Error(`Failed to load event history: ${error.message}`, { cause: error })
    }
  }

  checkValid (eventDTO) {
    if (!(eventDTO instanceof EventDTO)) {
      throw new TypeError('EventRepository: Expected EventDTO instance')
    }
    if (!eventDTO.isValid()) {
      throw new Error(`EventRepository: Invalid event: ${eventDTO.getValidationErrors().join(', ')}`)
    }
  }

  collectionName = 'events'
}
