import { addDays, isDateString, nextWeekday } from '@/utils/eventDates'

/**
 * A timetable slot's sessions over the school year: [{ date, startTime, endTime, classLetter, slot, adjustedFrom }].
 *
 * The slot repeats each week on its weekday, from the first to the last day of school. Its classes take
 * turns: each week the class is held, the next one in the rotation goes, so a slot with one class runs
 * every week and one with two alternates. A week can be:
 * - a no-school day: no class, and the class whose turn it was loses it
 * - adjusted 'cancelled': the same
 * - adjusted 'postponed': no class, and that class goes the next week instead, shifting the rest of the year
 * - adjusted 'moved': the same class on another date or at other times (adjustedFrom is the usual date)
 * An adjustment wins over a no-school day, so a week can be postponed rather than lost.
 *
 * @param {object} slot - { weekday, startTime, endTime, classes: [classLetter], adjustments: { [date]: { kind, date?, startTime?, endTime? } } }
 * @param {object} school - { first, last: 'YYYY-MM-DD', isNoSchool: date => boolean }
 */
export function timetableSessions (slot, { first, last, isNoSchool = () => false }) {
  const sessions = []
  const classes = slot.classes ?? []
  if (!isDateString(first) || !isDateString(last) || classes.length === 0) {
    return sessions
  }
  const adjustments = slot.adjustments ?? {}

  let turn = 0
  for (let date = nextWeekday(first, slot.weekday); date <= last; date = addDays(date, 7)) {
    const adjustment = adjustments[date]
    const classLetter = classes[turn % classes.length]
    if (adjustment?.kind === 'postponed') {
      continue
    }
    turn++
    if (adjustment?.kind === 'cancelled' || (!adjustment && isNoSchool(date))) {
      continue
    }
    if (adjustment?.kind === 'moved') {
      sessions.push({
        date: adjustment.date || date,
        startTime: adjustment.startTime || slot.startTime,
        endTime: adjustment.endTime || slot.endTime,
        classLetter,
        slot,
        adjustedFrom: date,
      })
      continue
    }
    sessions.push({ date, startTime: slot.startTime, endTime: slot.endTime, classLetter, slot, adjustedFrom: null })
  }
  return sessions
}

/**
 * Every slot's sessions, by date then time
 * @param {object[]} slots
 * @param {object} school - as timetableSessions takes it
 */
export function allTimetableSessions (slots, school) {
  return slots
    .flatMap(slot => timetableSessions(slot, school))
    .toSorted((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
}

// "08:30" → minutes since midnight
export function minutesOf (time) {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

// Whether two slots on the same weekday overlap in time
export function overlaps (a, b) {
  return a.weekday === b.weekday
    && minutesOf(a.startTime) < minutesOf(b.endTime)
    && minutesOf(b.startTime) < minutesOf(a.endTime)
}
