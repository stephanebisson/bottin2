// School year starts July 1 (summer prep counts as the new year)
export function getCurrentSchoolYear () {
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth() + 1
  return month >= 7 ? `${year}-${year + 1}` : `${year - 1}-${year}`
}

// The first and last day of a school year, as YYYY-MM-DD: July 1 to June 30
export function schoolYearRange (schoolYear = getCurrentSchoolYear()) {
  const startYear = Number.parseInt(schoolYear.split('-', 1)[0])
  return { first: `${startYear}-07-01`, last: `${startYear + 1}-06-30` }
}

// Whether every event lies within the current school year: the calendar holds only that year
export function inCurrentSchoolYear (events) {
  const { first, last } = schoolYearRange()
  return events.every(event => event.startDate >= first && event.endDate <= last)
}

// True if a Firestore Timestamp, Date or date string falls in the current school year
export function isInCurrentSchoolYear (value) {
  if (!value) {
    return false
  }
  const ts = value.toMillis ? value.toMillis() : new Date(value).getTime()
  const startYear = Number.parseInt(getCurrentSchoolYear().split('-', 1)[0])
  return ts >= new Date(startYear, 6, 1).getTime()
}

// Annual update deadline: Oct 31 of the school year's first year, ending at midnight Montreal time.
// Same rule as UPDATE_DEADLINE in functions/schoolYear.js: keep the two in step.
export function isPastUpdateDeadline (schoolYear = getCurrentSchoolYear(), now = new Date()) {
  const deadline = `${schoolYear.split('-', 1)[0]}-10-31`
  // en-CA writes dates as YYYY-MM-DD, so the strings compare in date order
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).format(now)
  return today > deadline
}
