// Event dates. All-day events use YYYY-MM-DD strings so the day never shifts with time zones;
// "today" is the school's day (America/Montreal is an alias of America/Toronto).
const SCHOOL_TIME_ZONE = 'America/Toronto'
const DAY = 24 * 60 * 60 * 1000

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export function isDateString (value) {
  return typeof value === 'string' && DATE_PATTERN.test(value)
    && !Number.isNaN(new Date(`${value}T00:00:00Z`).getTime())
}

// The school's date of an instant, as YYYY-MM-DD (en-CA writes dates that way)
export function schoolDate (now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: SCHOOL_TIME_ZONE }).format(now)
}

// Whole days from one YYYY-MM-DD date to another (negative when `to` is earlier)
export function daysBetween (from, to) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY)
}

// School year of a YYYY-MM-DD date: it starts July 1, as getCurrentSchoolYear does
export function schoolYearOfDate (date) {
  const year = Number(date.slice(0, 4))
  const month = Number(date.slice(5, 7))
  return month >= 7 ? `${year}-${year + 1}` : `${year - 1}-${year}`
}

// A Date from a Date, a Firestore Timestamp, a date-time string or milliseconds; null if none
export function toDate (value) {
  if ([null, undefined, ''].includes(value)) {
    return null
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value
  }
  if (typeof value.toDate === 'function') {
    return value.toDate()
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const HOUR = 60 * 60 * 1000

// "vendredi 14 février", or "14 février" with weekday: false; French writes the first "1er"
export function formatEventDate (date, locale = 'fr', { weekday = true, month = true } = {}) {
  const parts = new Intl.DateTimeFormat(locale === 'fr' ? 'fr-CA' : 'en-CA', {
    weekday: weekday ? 'long' : undefined,
    day: 'numeric',
    month: month ? 'long' : undefined,
    timeZone: 'UTC',
  }).formatToParts(new Date(`${date}T00:00:00Z`))
  return parts
    .map(part => (part.type === 'day' && part.value === '1' && locale === 'fr' ? '1er' : part.value))
    .join('')
}

// One day, "du 18 au 19 décembre", or "du 21 décembre au 1er janvier"
export function formatEventDates (event, locale = 'fr') {
  if (!event.isMultiDay) {
    return formatEventDate(event.startDate, locale)
  }
  const sameMonth = event.startDate.slice(0, 7) === event.endDate.slice(0, 7)
  const from = formatEventDate(event.startDate, locale, { weekday: false, month: !sameMonth })
  const to = formatEventDate(event.endDate, locale, { weekday: false })
  return locale === 'fr' ? `du ${from} au ${to}` : `${from} to ${to}`
}

// "23 h 59" / "11:59 p.m.", school time
export function formatTime (date, locale = 'fr') {
  return new Intl.DateTimeFormat(locale === 'fr' ? 'fr-CA' : 'en-CA', {
    hour: 'numeric', minute: '2-digit', timeZone: SCHOOL_TIME_ZONE,
  }).format(date)
}

// A time of day ("09:30") as the locale writes it: "9 h 30"
export function formatClockTime (time, locale = 'fr') {
  return new Intl.DateTimeFormat(locale === 'fr' ? 'fr-CA' : 'en-CA', {
    hour: 'numeric', minute: '2-digit', timeZone: 'UTC',
  }).format(new Date(`1970-01-01T${time}:00Z`))
}

// "9 h à 11 h 30", or "9 h" with no end; '' with no start
export function formatTimeRange (startTime, endTime, locale = 'fr') {
  if (!startTime) {
    return ''
  }
  const start = formatClockTime(startTime, locale)
  if (!endTime) {
    return start
  }
  return `${start} ${locale === 'fr' ? 'à' : 'to'} ${formatClockTime(endTime, locale)}`
}

/**
 * When a deadline falls, relative to now, for the i18n key `events.closes.<when>`:
 * { when: 'hours', value: 5 } | { when: 'today' | 'tomorrow', value: time } | { when: 'date', value: date, time }
 */
export function describeDeadline (deadline, now = new Date(), locale = 'fr') {
  const hours = Math.ceil((deadline - now) / HOUR)
  if (hours <= 12) {
    return { when: 'hours', value: Math.max(hours, 1) }
  }
  const days = daysBetween(schoolDate(now), schoolDate(deadline))
  const time = formatTime(deadline, locale)
  if (days === 0) {
    return { when: 'today', value: time }
  }
  if (days === 1) {
    return { when: 'tomorrow', value: time }
  }
  return { when: 'date', value: formatEventDate(schoolDate(deadline), locale), time }
}

// For a datetime-local input: "2027-02-05T23:59" in the browser's time zone
export function toDateTimeInput (date) {
  if (!date) {
    return ''
  }
  const pad = number => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

// Whole days on 'YYYY-MM-DD' dates, in UTC so no time zone shifts them
export function addDays (date, days) {
  const day = new Date(`${date}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + days)
  return day.toISOString().slice(0, 10)
}

// 0 for Sunday to 6 for Saturday
export function weekdayOf (date) {
  return new Date(`${date}T00:00:00Z`).getUTCDay()
}

// The first such weekday on or after the date
export function nextWeekday (date, weekday) {
  return addDays(date, (weekday - weekdayOf(date) + 7) % 7)
}

/**
 * Every week from the first date to the last, on the first date's weekday, leaving out the days
 * `skip` says are off (no school): { dates, skipped }.
 */
export function weeklyDates (first, last, skip = () => false) {
  const dates = []
  const skipped = []
  if (!isDateString(first) || !isDateString(last)) {
    return { dates, skipped }
  }
  for (let date = first; date <= last; date = addDays(date, 7)) {
    (skip(date) ? skipped : dates).push(date)
  }
  return { dates, skipped }
}
