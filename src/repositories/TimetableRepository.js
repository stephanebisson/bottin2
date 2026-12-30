import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  FieldPath,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore'
import { TimetableSlotDTO } from '@/dto/TimetableSlotDTO.js'
import { db } from '@/firebase'
import { diffFields } from '@/utils/fieldDiff'

/**
 * Timetable Repository: /timetable, the weekly specialist classes. Admins only write it.
 * Updates write only the fields that changed, as field paths, so an older app version never
 * erases fields it doesn't know, and one week's adjustment never overwrites another's.
 */
export class TimetableRepository {
  constructor () {
    this.collectionRef = collection(db, this.collectionName)
  }

  async getBySchoolYear (schoolYear) {
    try {
      const snapshot = await getDocs(query(this.collectionRef, where('schoolYear', '==', schoolYear)))
      return TimetableSlotDTO.fromFirestoreSnapshot(snapshot)
        .toSorted((a, b) => a.weekday - b.weekday || a.startTime.localeCompare(b.startTime))
    } catch (error) {
      console.error('TimetableRepository: Error loading timetable:', error)
      throw new Error(`Failed to load timetable: ${error.message}`, { cause: error })
    }
  }

  // @returns {Promise<string>} the new slot's id
  async create (slotDTO, actor) {
    this.checkValid(slotDTO)
    try {
      const docRef = await addDoc(this.collectionRef, {
        ...slotDTO.toFirestore(),
        createdBy: actor,
        updatedBy: actor,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
      return docRef.id
    } catch (error) {
      console.error('TimetableRepository: Error creating slot:', error)
      throw new Error(`Failed to create timetable slot: ${error.message}`, { cause: error })
    }
  }

  async update (before, after, actor) {
    this.checkValid(after)
    await this.writeChanges(before.id, diffFields(before.toFirestore(), after.toFirestore()), actor)
  }

  // One week's adjustment, by its usual date; null puts the week back as it was
  async setAdjustment (slotId, date, adjustment, actor) {
    const path = ['adjustments', date]
    await this.writeChanges(slotId, [adjustment
      ? { path, value: adjustment, deleted: false }
      : { path, deleted: true }], actor)
  }

  async writeChanges (slotId, changes, actor) {
    if (changes.length === 0) {
      return
    }
    const fieldsAndValues = changes.flatMap(({ path, value, deleted }) =>
      [new FieldPath(...path), deleted ? deleteField() : value])
    try {
      await updateDoc(doc(db, this.collectionName, slotId),
        ...fieldsAndValues, 'updatedBy', actor, 'updatedAt', serverTimestamp())
    } catch (error) {
      console.error(`TimetableRepository: Error updating slot ${slotId}:`, error)
      throw new Error(`Failed to update timetable slot: ${error.message}`, { cause: error })
    }
  }

  async delete (id) {
    try {
      await deleteDoc(doc(db, this.collectionName, id))
    } catch (error) {
      console.error(`TimetableRepository: Error deleting slot ${id}:`, error)
      throw new Error(`Failed to delete timetable slot: ${error.message}`, { cause: error })
    }
  }

  checkValid (slotDTO) {
    if (!(slotDTO instanceof TimetableSlotDTO)) {
      throw new TypeError('TimetableRepository: Expected TimetableSlotDTO instance')
    }
    if (!slotDTO.isValid()) {
      throw new Error(`TimetableRepository: Invalid slot: ${slotDTO.getValidationErrors().join(', ')}`)
    }
  }

  collectionName = 'timetable'
}
