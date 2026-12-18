/**
 * Event Data Transfer Object: one calendar event of any type (/events).
 *
 * Unlike the other DTOs, it keeps every field it doesn't know and writes it back unchanged,
 * because an installed app can run an older version: it must never erase what a newer version wrote.
 * The type's own fields live in `details`, checked by the type's validateDetails (config/eventTypes.js).
 */
import { getEventType } from '@/config/eventTypes'
import { isDateString, schoolYearOfDate } from '@/utils/eventDates'

export const EVENT_STATUSES = ['published', 'cancelled']
export const AUDIENCE_TYPES = ['all', 'level', 'class']
export const NOT_GOING = 'notGoing'
export const NEED_KINDS = ['people']
export const SCHEMA_VERSION = 1

// Fields the history and the repository set, not the event's content
const META_FIELDS = new Set(['createdBy', 'updatedBy', 'createdAt', 'updatedAt'])

const CONTENT_FIELDS = new Set([
  'type', 'title', 'description', 'location', 'allDay', 'startDate', 'endDate', 'start', 'end',
  'audience', 'status', 'needs', 'attendance', 'dismissed', 'details', 'schemaVersion', 'schoolYear', 'seriesId',
])

function isPlainObject (value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function trimmed (value) {
  return value === null || value === undefined ? '' : String(value).trim()
}

export class EventDTO {
  constructor (data = {}) {
    const { id, ...fields } = data
    this.id = id || null

    // Kept as they are and written back unchanged
    this.unknownFields = Object.fromEntries(Object.entries(fields)
      .filter(([key, value]) => !CONTENT_FIELDS.has(key) && !META_FIELDS.has(key) && value !== undefined))

    this.type = trimmed(fields.type)
    this.title = trimmed(fields.title)
    this.description = trimmed(fields.description)
    this.location = trimmed(fields.location)
    this.allDay = fields.allDay !== false
    this.startDate = trimmed(fields.startDate)
    this.endDate = trimmed(fields.endDate) || this.startDate
    this.start = fields.start ?? null
    this.end = fields.end ?? null

    const audience = isPlainObject(fields.audience) ? fields.audience : {}
    this.audience = {
      ...audience,
      type: AUDIENCE_TYPES.includes(audience.type) ? audience.type : 'all',
      ids: Array.isArray(audience.ids) ? audience.ids : [],
    }
    this.status = EVENT_STATUSES.includes(fields.status) ? fields.status : 'published'
    // Events created together (a weekly series, a day's ateliers) share it, so they can be deleted together
    this.seriesId = fields.seriesId || null
    // Needs keyed by id; each commitment keyed by who made it, so two sign-ups never overwrite each other.
    // A kind this version doesn't know is kept as it is
    const needs = isPlainObject(fields.needs) ? fields.needs : {}
    this.needs = Object.fromEntries(Object.entries(needs)
      .filter(([, need]) => isPlainObject(need))
      .map(([needId, need]) => [needId, {
        ...need,
        kind: need.kind ?? 'people',
        label: trimmed(need.label),
        quantity: Number.isInteger(need.quantity) && need.quantity > 0 ? need.quantity : 1,
        commitments: isPlainObject(need.commitments) ? need.commitments : {},
      }]))

    const attendance = isPlainObject(fields.attendance) ? fields.attendance : {}
    this.attendance = {
      ...attendance,
      options: isPlainObject(attendance.options) ? attendance.options : {},
      responses: isPlainObject(attendance.responses) ? attendance.responses : {},
    }
    this.dismissed = isPlainObject(fields.dismissed) ? fields.dismissed : {}

    // Known types check their own details; an unknown type's are kept as they are
    const details = isPlainObject(fields.details) ? fields.details : {}
    const type = getEventType(this.type)
    if (type?.validateDetails) {
      const result = type.validateDetails(details)
      this.details = result.details
      this.detailsErrors = result.errors
    } else {
      this.details = details
      this.detailsErrors = []
    }

    this.schemaVersion = fields.schemaVersion ?? SCHEMA_VERSION

    this.createdBy = fields.createdBy ?? null
    this.updatedBy = fields.updatedBy ?? null
    this.createdAt = fields.createdAt ?? null
    this.updatedAt = fields.updatedAt ?? null
  }

  // Derived from the date so a year's events are loaded and cleaned up together
  get schoolYear () {
    return isDateString(this.startDate) ? schoolYearOfDate(this.startDate) : null
  }

  // A type this app version doesn't know is shown but not edited
  get isKnownType () {
    return getEventType(this.type) !== null
  }

  get isNoSchool () {
    return !!getEventType(this.type)?.noSchool
  }

  get isCancelled () {
    return this.status === 'cancelled'
  }

  get isMultiDay () {
    return this.endDate !== this.startDate
  }

  // Attendance options in their order: [{ id, label, order }]
  get attendanceOptions () {
    return Object.entries(this.attendance.options)
      .map(([id, option]) => ({ ...option, id }))
      .toSorted((a, b) => (a.order ?? 0) - (b.order ?? 0))
  }

  get hasAttendanceOptions () {
    return Object.keys(this.attendance.options).length > 0
  }

  // Needs in their order: [{ id, kind, label, quantity, startTime, endTime, commitments, filled }]
  get needsList () {
    return Object.entries(this.needs)
      .map(([id, need]) => ({
        ...need,
        id,
        filled: Object.values(need.commitments).reduce((sum, commitment) => sum + (commitment?.quantity ?? 1), 0),
      }))
      .toSorted((a, b) => (a.order ?? 0) - (b.order ?? 0))
  }

  get hasNeeds () {
    return Object.keys(this.needs).length > 0
  }

  // Needs the person (parent id, or account for users with no parent record) signed up for
  committedNeeds (whoKey) {
    return whoKey ? this.needsList.filter(need => need.commitments[whoKey]) : []
  }

  // A child's answer: an option id, NOT_GOING, or null
  responseOf (studentId) {
    return this.attendance.responses[studentId]?.option ?? null
  }

  isDismissed (parentId, itemKey) {
    return !!parentId && !!this.dismissed[parentId]?.[itemKey]
  }

  isValid () {
    return this.getValidationErrors().length === 0
  }

  // i18n keys of what is wrong
  getValidationErrors () {
    const errors = []
    if (!this.type) {
      errors.push('events.error.type')
    }
    if (!isDateString(this.startDate)) {
      errors.push('events.error.startDate')
    } else if (!isDateString(this.endDate) || this.endDate < this.startDate) {
      errors.push('events.error.endDate')
    }
    if (this.audience.type !== 'all' && this.audience.ids.length === 0) {
      errors.push('events.error.audience')
    }
    if (this.needsList.some(need => need.startTime && need.endTime && need.endTime <= need.startTime)) {
      errors.push('events.error.needTimes')
    }
    errors.push(...this.detailsErrors)
    return errors
  }

  /**
   * The event's content for Firestore, unknown fields included. Creation and update
   * metadata (createdBy, updatedBy, createdAt, updatedAt) are set by EventRepository.
   */
  toFirestore () {
    const data = {
      ...this.unknownFields,
      type: this.type,
      title: this.title,
      description: this.description,
      location: this.location,
      allDay: this.allDay,
      startDate: this.startDate,
      endDate: this.endDate,
      start: this.start,
      end: this.end,
      audience: this.audience,
      status: this.status,
      seriesId: this.seriesId,
      needs: this.needs,
      attendance: this.attendance,
      dismissed: this.dismissed,
      details: this.details,
      schemaVersion: this.schemaVersion,
      schoolYear: this.schoolYear,
    }
    return data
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

  // A copy with some fields changed, unknown ones still kept
  withUpdates (updates) {
    return new EventDTO({ ...this.toJSON(), ...updates })
  }

  static fromFirestore (doc) {
    if (!doc.exists()) {
      throw new Error('Document does not exist')
    }
    return new EventDTO({ id: doc.id, ...doc.data() })
  }

  // Events that can't be read are skipped; unknown types are kept and shown read-only
  static fromFirestoreSnapshot (snapshot) {
    return snapshot.docs
      .map(doc => {
        try {
          return EventDTO.fromFirestore(doc)
        } catch (error) {
          console.warn(`Failed to create EventDTO from document ${doc.id}:`, error)
          return null
        }
      })
      .filter(dto => dto !== null && isDateString(dto.startDate))
  }
}
