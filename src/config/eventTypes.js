/**
 * Event types. Every event shares dates, audience, status, attendance, dismissals and history;
 * a type adds what is its own:
 * - validateDetails(details) → { details, errors }: checks and normalizes its `details`
 * - homeItems(event, ctx) → items for one parent's "À venir" card (see collectHomeItems)
 * - fieldLabels: i18n keys naming its fields in the history
 * Form, summary and detail components are mapped by type in src/components/events/eventTypeComponents.js.
 *
 * adminOnly types are also listed in firestore.rules (adminOnlyTypes()): eventTypes.test.js keeps the two in step.
 */
import { daysBetween, toDate } from '@/utils/eventDates'

// How far ahead the home card looks by default
export const HOME_DAYS_AHEAD = 14
// A daycare sign-up becomes urgent this close to its deadline
const DAY = 24 * 60 * 60 * 1000
export const URGENT_BEFORE_CLOSE = 2 * DAY

// No status until the school announces one: the app only relays it
export const DAYCARE_STATUSES = ['open', 'closed']

export const isDaycareOpen = event => event.details?.daycare?.status === 'open'

export const PRIORITIES = ['urgent', 'action', 'info']

// History labels of the fields every event has
export const BASE_FIELD_LABELS = {
  'title': 'events.field.title',
  'description': 'events.field.description',
  'startDate': 'events.field.startDate',
  'endDate': 'events.field.endDate',
  'status': 'events.field.status',
  'audience': 'events.field.audience',
  'location': 'events.field.location',
  'needs': 'events.field.needs',
  'attendance.options': 'events.field.attendanceOptions',
  'attendance.responses': 'events.field.attendanceResponses',
  'dismissed': 'events.field.dismissed',
}

function trimmed (value) {
  return value === null || value === undefined ? '' : String(value).trim()
}

// "Pas d'école" on the card, from two weeks before until the last day
function noSchoolItem (event, { today }) {
  if (event.endDate < today || daysBetween(today, event.startDate) > HOME_DAYS_AHEAD) {
    return null
  }
  return { key: 'noSchool', priority: 'info', due: event.startDate, kind: 'noSchool' }
}

function validatePedagogicalDay (details = {}) {
  const errors = []
  const daycare = details.daycare ?? {}
  const status = DAYCARE_STATUSES.includes(daycare.status) ? daycare.status : null

  // Only an open daycare takes sign-ups
  let registration = null
  const given = daycare.registration
  if (status === 'open' && given && (given.opensAt || given.closesAt || given.url)) {
    const opensAt = toDate(given.opensAt)
    const closesAt = toDate(given.closesAt)
    const url = trimmed(given.url)
    if (!opensAt || !closesAt) {
      errors.push('events.error.registrationDates')
    } else if (closesAt <= opensAt) {
      errors.push('events.error.registrationOrder')
    }
    if (!/^https:\/\/\S+$/.test(url)) {
      errors.push('events.error.registrationUrl')
    }
    registration = { opensAt, closesAt, url }
  }

  return {
    // Fields this version doesn't know are kept
    details: {
      ...details,
      theme: trimmed(details.theme),
      activities: trimmed(details.activities),
      daycare: { ...daycare, status, registration },
    },
    errors,
  }
}

/**
 * The pedagogical day's action item: the daycare sign-up and, for each of the parent's
 * children with no answer yet, where they are going. Gone once there is nothing left to do.
 */
function pedagogicalDayAction (event, { children, now, today }) {
  if (event.endDate < today) {
    return null
  }
  const daysToEvent = daysBetween(today, event.startDate)

  const daycare = event.details.daycare ?? {}
  const registration = daycare.status === 'open' ? daycare.registration : null
  let signup = null
  if (registration?.opensAt && registration?.closesAt) {
    const opensAt = toDate(registration.opensAt)
    const closesAt = toDate(registration.closesAt)
    if (now < opensAt) {
      signup = opensAt - now <= HOME_DAYS_AHEAD * DAY ? 'notYetOpen' : null
    } else if (now < closesAt) {
      signup = 'open'
    }
  }

  // The choices are where the daycare takes the children, so they are asked only when it is open
  const unansweredChildIds = isDaycareOpen(event) && event.hasAttendanceOptions
    ? children.filter(child => !event.attendance.responses[child.id]).map(child => child.id)
    : []
  const askAttendance = unansweredChildIds.length > 0 && (signup === 'open' || daysToEvent <= HOME_DAYS_AHEAD)

  let priority
  let due
  if (signup === 'open') {
    const closesAt = toDate(registration.closesAt)
    priority = closesAt - now <= URGENT_BEFORE_CLOSE ? 'urgent' : 'action'
    due = closesAt
  } else if (askAttendance) {
    priority = 'action'
    due = event.startDate
  } else if (signup === 'notYetOpen') {
    priority = 'info'
    due = toDate(registration.opensAt)
  } else {
    return null
  }

  return {
    key: 'daycareSignup',
    priority,
    due,
    kind: 'pedagogicalDay',
    props: { signup, unansweredChildIds: askAttendance ? unansweredChildIds : [] },
  }
}

export const EVENT_TYPES = {
  pedagogicalDay: {
    adminOnly: true,
    noSchool: true,
    allDay: true,
    attendance: true,
    validateDetails: validatePedagogicalDay,
    homeItems: (event, ctx) => [noSchoolItem(event, ctx), pedagogicalDayAction(event, ctx)],
    fieldLabels: {
      'details.theme': 'events.field.theme',
      'details.activities': 'events.field.activities',
      'details.daycare.status': 'events.field.daycareStatus',
      'details.daycare.registration': 'events.field.daycareRegistration',
    },
  },
  holiday: {
    adminOnly: true,
    noSchool: true,
    allDay: true,
    homeItems: (event, ctx) => [noSchoolItem(event, ctx)],
    fieldLabels: {},
  },
  // The first and last day of school: one each a year, set by admins, for everyone
  firstDay: schoolDayType(),
  lastDay: schoolDayType(),
  // Each class's weekly slot, created as a series by the library committee, which fills it itself;
  // families see their own children's classes
  library: activityType({ color: 'teal', helpWanted: false, committee: 'Bibliothèque', audienceOnly: true }),
  // Several each Wednesday afternoon, for the whole school, created by the ateliers committee
  workshop: activityType({ color: 'deep-purple', committee: 'Ateliers' }),
  // A class's morning with parents, on the dates the teacher announces
  parentMorning: activityType({ color: 'pink' }),
  // The catch-all, last in the list: any parent creates one; its audience decides whose home card it reaches
  classActivity: activityType({ color: 'primary', creatorItem: true }),
}

// The first or last day of school: a single date on everyone's card in the coming days
function schoolDayType () {
  return {
    adminOnly: true,
    allDay: true,
    singleDay: true,
    color: 'indigo',
    homeItems: (event, { today }) => (event.endDate >= today && daysBetween(today, event.startDate) <= HOME_DAYS_AHEAD
      ? [{ key: 'schoolDay', priority: 'info', due: event.startDate, kind: 'generic' }]
      : []),
    fieldLabels: {},
  }
}

// The first and last day of school of the loaded year, when admins have set them
export function schoolDays (events) {
  const dayOf = type => events.find(event => event.type === type && !event.isCancelled)?.startDate ?? null
  return { first: dayOf('firstDay'), last: dayOf('lastDay') }
}

/**
 * A type built on activities: a time, a place, an audience and parent needs.
 * - helpWanted: families in the audience are asked while a need has room
 * - creatorItem: its creator follows how the needs stand
 * - committee: the committee (by name) that creates them and, with the admins, sees them all;
 *   its members are asked in the coming days when no one else is (helpWanted false)
 * - audienceOnly: others see only those for their children's classes, and their own sign-ups
 */
function activityType ({ color, helpWanted = true, creatorItem = false, committee = null, audienceOnly = false }) {
  return {
    color,
    needs: true,
    audience: true,
    committee,
    audienceOnly,
    // Its volunteers still see it once cancelled
    homeItemsWhenCancelled: true,
    validateDetails: validateClassActivity,
    homeItems: (event, ctx) => activityItems(event, ctx, { helpWanted, creatorItem, committee }),
    fieldLabels: {
      'details.startTime': 'events.field.time',
      'details.endTime': 'events.field.time',
    },
  }
}

// Optional start and end times of the day: "09:00"
function validateClassActivity (details = {}) {
  const errors = []
  const time = value => (/^\d{2}:\d{2}$/.test(value ?? '') ? value : '')
  const startTime = time(details.startTime)
  const endTime = time(details.endTime)
  if (startTime && endTime && endTime <= startTime) {
    errors.push('events.error.times')
  }
  return { details: { ...details, startTime, endTime }, errors }
}

// Whether the event is for one of these children: the whole school, their grade, or their class
export function isForChildren (event, children) {
  const { type, ids } = event.audience
  if (type === 'level') {
    return children.some(child => ids.includes(child.level))
  }
  if (type === 'class') {
    return children.some(child => ids.includes(child.className))
  }
  return true
}

/**
 * An activity on one parent's card, one item at most, and only when there is something to do or to know:
 * - their own sign-up ("Vous participez"), kept when the event is cancelled
 * - for its creator, how the needs stand (creatorItem)
 * - for families in its audience, help wanted while a need has room (helpWanted)
 * An activity with nothing to do stays on the calendar only.
 */
function activityItems (event, { parentId, uid, children, today, committees }, { helpWanted, creatorItem, committee }) {
  if (event.endDate < today) {
    return []
  }
  const item = (key, priority, role) => ({ key, priority, due: event.startDate, kind: 'activity', props: { role } })
  if (event.committedNeeds(parentId).length > 0) {
    return [item('volunteering', 'info', 'volunteer')]
  }
  if (event.isCancelled) {
    return []
  }
  if (creatorItem && uid && event.createdBy?.uid === uid && event.hasNeeds) {
    return [item('myRequest', 'info', 'creator')]
  }
  if (!event.needsList.some(need => need.filled < need.quantity)) {
    return []
  }
  if (helpWanted && isForChildren(event, children)) {
    return [item('helpWanted', 'action', 'helpWanted')]
  }
  // Its committee fills the slots no family is asked for, those coming soon first
  const isMember = !!committee && !!committees?.has(committee.toLowerCase())
  if (!helpWanted && isMember && daysBetween(today, event.startDate) <= HOME_DAYS_AHEAD) {
    return [item('helpWanted', 'action', 'helpWanted')]
  }
  return []
}

export function getEventType (type) {
  return Object.hasOwn(EVENT_TYPES, type) ? EVENT_TYPES[type] : null
}

// The event's title, or its type's name ("Journée pédagogique") when it has none
export function eventTitle (event, $i18n) {
  return event.title || $i18n(`events.type.${getEventType(event.type) ? event.type : 'unknown'}`)
}

export const ADMIN_ONLY_TYPES = Object.keys(EVENT_TYPES).filter(type => EVENT_TYPES[type].adminOnly)

// History label of a field path such as ['details', 'daycare', 'status']: the longest labelled prefix
export function fieldLabel (type, path) {
  const labels = { ...BASE_FIELD_LABELS, ...getEventType(type)?.fieldLabels }
  for (let length = path.length; length > 0; length--) {
    const key = path.slice(0, length).join('.')
    if (labels[key]) {
      return labels[key]
    }
  }
  return null
}

// An event of a type this app version doesn't know: shown as a plain upcoming event
function genericItem (event, { today }) {
  if (event.endDate < today || daysBetween(today, event.startDate) > HOME_DAYS_AHEAD) {
    return null
  }
  return { key: 'event', priority: 'info', due: event.startDate, kind: 'generic' }
}

function dueMillis (due) {
  return due instanceof Date ? due.getTime() : Date.parse(`${due}T00:00:00`)
}

/**
 * Every item of the "À venir" card for one parent, most urgent first, then by due date.
 * @param {EventDTO[]} events
 * @param {object} ctx - { parentId, uid, children: [{ id, fullName, level, className }], now: Date, today: 'YYYY-MM-DD' }
 * @returns {Array<{ key, priority, due, kind, props?, event }>}
 */
export function collectHomeItems (events, ctx) {
  const items = []
  for (const event of events) {
    const type = getEventType(event.type)
    if (event.isCancelled && !type?.homeItemsWhenCancelled) {
      continue
    }
    const eventItems = type?.homeItems ? type.homeItems(event, ctx) : [genericItem(event, ctx)]
    for (const item of eventItems) {
      if (item && !event.isDismissed(ctx.parentId, item.key)) {
        items.push({ ...item, event })
      }
    }
  }
  return items.toSorted((a, b) =>
    PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) || dueMillis(a.due) - dueMillis(b.due))
}
