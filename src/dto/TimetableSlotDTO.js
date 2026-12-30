/**
 * Timetable Slot Data Transfer Object: one weekly specialist class (/timetable), such as
 * English on Tuesdays 10:15–11:30, with the classes that take turns in it and the weeks adjusted.
 *
 * Like EventDTO it keeps fields it doesn't know and writes them back unchanged, so an older
 * installed app never erases what a newer one wrote. Sessions are computed by timetableSessions.
 */
import { ADJUSTMENT_KINDS, getSubject, SCHOOL_WEEKDAYS } from '@/config/timetable'
import { isDateString } from '@/utils/eventDates'

const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/

const META_FIELDS = new Set(['createdBy', 'updatedBy', 'createdAt', 'updatedAt'])
const CONTENT_FIELDS = new Set(['subject', 'weekday', 'startTime', 'endTime', 'classes', 'teacher', 'adjustments', 'schoolYear'])

function isPlainObject (value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function trimmed (value) {
  return value === null || value === undefined ? '' : String(value).trim()
}

export const isTime = value => typeof value === 'string' && TIME_PATTERN.test(value)

// A week's adjustment, or null when it can't be read
export function normalizeAdjustment (adjustment) {
  if (!isPlainObject(adjustment) || !ADJUSTMENT_KINDS.includes(adjustment.kind)) {
    return null
  }
  if (adjustment.kind !== 'moved') {
    return { kind: adjustment.kind }
  }
  return {
    kind: 'moved',
    date: isDateString(adjustment.date) ? adjustment.date : null,
    startTime: isTime(adjustment.startTime) ? adjustment.startTime : null,
    endTime: isTime(adjustment.endTime) ? adjustment.endTime : null,
  }
}

export class TimetableSlotDTO {
  constructor (data = {}) {
    const { id, ...fields } = data
    this.id = id || null

    this.unknownFields = Object.fromEntries(Object.entries(fields)
      .filter(([key, value]) => !CONTENT_FIELDS.has(key) && !META_FIELDS.has(key) && value !== undefined))

    this.subject = trimmed(fields.subject)
    this.weekday = Number(fields.weekday) || null
    this.startTime = trimmed(fields.startTime)
    this.endTime = trimmed(fields.endTime)
    // Class letters, in the order they take turns
    this.classes = Array.isArray(fields.classes) ? fields.classes.filter(Boolean) : []
    // The specialist teacher's staff id, if any
    this.teacher = fields.teacher || null
    // Keyed by the usual date of the week adjusted
    const adjustments = isPlainObject(fields.adjustments) ? fields.adjustments : {}
    this.adjustments = Object.fromEntries(Object.entries(adjustments)
      .map(([date, adjustment]) => [date, normalizeAdjustment(adjustment)])
      .filter(([date, adjustment]) => isDateString(date) && adjustment))
    this.schoolYear = trimmed(fields.schoolYear)

    this.createdBy = fields.createdBy ?? null
    this.updatedBy = fields.updatedBy ?? null
    this.createdAt = fields.createdAt ?? null
    this.updatedAt = fields.updatedAt ?? null
  }

  get subjectColor () {
    return getSubject(this.subject)?.color ?? 'grey'
  }

  // Classes alternate in it, rather than one class every week
  get isRotation () {
    return this.classes.length > 1
  }

  isValid () {
    return this.getValidationErrors().length === 0
  }

  // i18n keys of what is wrong
  getValidationErrors () {
    const errors = []
    if (!getSubject(this.subject)) {
      errors.push('timetable.error.subject')
    }
    if (!SCHOOL_WEEKDAYS.includes(this.weekday)) {
      errors.push('timetable.error.weekday')
    }
    if (!isTime(this.startTime) || !isTime(this.endTime)) {
      errors.push('timetable.error.times')
    } else if (this.endTime <= this.startTime) {
      errors.push('timetable.error.timeOrder')
    }
    if (this.classes.length === 0) {
      errors.push('timetable.error.classes')
    }
    if (!this.schoolYear) {
      errors.push('timetable.error.schoolYear')
    }
    return errors
  }

  // The slot's content for Firestore, unknown fields included; metadata is set by TimetableRepository
  toFirestore () {
    return {
      ...this.unknownFields,
      subject: this.subject,
      weekday: this.weekday,
      startTime: this.startTime,
      endTime: this.endTime,
      classes: this.classes,
      teacher: this.teacher,
      adjustments: this.adjustments,
      schoolYear: this.schoolYear,
    }
  }

  toJSON () {
    return {
      id: this.id,
      ...this.toFirestore(),
      createdBy: this.createdBy,
      updatedBy: this.updatedBy,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    }
  }

  withUpdates (updates) {
    return new TimetableSlotDTO({ ...this.toJSON(), ...updates })
  }

  static fromFirestore (doc) {
    if (!doc.exists()) {
      throw new Error('Document does not exist')
    }
    return new TimetableSlotDTO({ id: doc.id, ...doc.data() })
  }

  static fromFirestoreSnapshot (snapshot) {
    return snapshot.docs
      .map(doc => {
        try {
          return TimetableSlotDTO.fromFirestore(doc)
        } catch (error) {
          console.warn(`Failed to create TimetableSlotDTO from document ${doc.id}:`, error)
          return null
        }
      })
      .filter(Boolean)
  }
}
