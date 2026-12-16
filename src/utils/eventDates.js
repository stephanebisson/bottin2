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
