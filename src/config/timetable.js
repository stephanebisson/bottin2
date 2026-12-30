/**
 * The class timetable: weekly specialist classes (English, phys ed, music…), set by admins on the
 * Horaire page and shown on the calendar and class cards. Its sessions are computed, not stored:
 * see timetableSessions in src/utils/timetable.js.
 */

// Subjects in the order the Horaire page offers them, each with its colour; labels are `timetable.subject.<key>`.
// Each subject's teacher is the staff member whose title is staffTitle (set on the staff record)
export const SUBJECTS = [
  { key: 'english', color: 'blue', staffTitle: 'Anglais' },
  { key: 'physicalEducation', color: 'green', staffTitle: 'Éducation physique' },
  { key: 'visualArts', color: 'orange', staffTitle: 'Arts plastiques' },
]

export function getSubject (key) {
  return SUBJECTS.find(subject => subject.key === key) ?? null
}

const normalized = text => (text ?? '').trim().toLocaleLowerCase('fr')

// The subject's teacher: the school's staff member with its title, or null
export function subjectTeacher (key, staff = []) {
  const title = normalized(getSubject(key)?.staffTitle)
  return (title && staff.find(member => member.group === 'EF' && normalized(member.title) === title)) || null
}

// Monday to Friday, as weekdayOf counts them (0 is Sunday)
export const SCHOOL_WEEKDAYS = [1, 2, 3, 4, 5]

/**
 * What can happen to one week's session, entered by admins on its date:
 * - cancelled: no class that week; the class loses its turn (a no-school day does the same on its own)
 * - postponed: no class that week; the class whose turn it was goes the next week, and the rotation shifts
 * - moved: the same class, on another day or at another time that week
 */
export const ADJUSTMENT_KINDS = ['cancelled', 'postponed', 'moved']

// The Horaire page's grid: from the morning entry to the end of the afternoon
export const GRID_START = '08:00'
export const GRID_END = '16:00'
