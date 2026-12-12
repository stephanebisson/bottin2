/**
 * School Location Configuration
 *
 * Define the school's physical location
 */

// School physical address
export const SCHOOL_LOCATION = {
  name: 'Étoile filante',
  address: '5619, chemin de la Côte-Saint-Antoine',
  city: 'Montreal',
  postal_code: 'H4A 1R5', // TODO: Update with actual postal code
  province: 'Québec',
  country: 'Canada',
  phone: '5145965682',
  email: 'efilante@cssdm.gouv.qc.ca',
}

// Daily schedule, the same every school day, split at lunch. Times are 24-hour
// "HH:MM", formatted per language by formatScheduleTime. Items are either
// { type: 'note', text: { fr, en } } or { type: 'entry', time, until?, what: { fr, en }, exception? },
// where exception { day: { fr, en }, time } or { day, text: { fr, en } } is the one day it differs:
// another time, or words such as "Aucune" when it does not happen that day.
export const SCHOOL_SCHEDULE = [
  {
    title: { fr: 'Matin', en: 'Morning' },
    items: [
      { type: 'note', text: { fr: 'Surveillance dans la cour à partir de 8 h 08', en: 'Schoolyard supervision from 8:08 a.m.' } },
      { type: 'entry', time: '08:13', what: { fr: 'Entrée des élèves', en: 'Students come in' } },
      { type: 'entry', time: '10:30', until: '10:45', what: { fr: 'Récréation', en: 'Recess' } },
      { type: 'entry', time: '11:47', what: { fr: 'Fin des cours', en: 'End of classes' } },
    ],
  },
  {
    title: { fr: 'Après-midi', en: 'Afternoon' },
    items: [
      { type: 'entry', time: '13:10', what: { fr: 'Entrée des élèves', en: 'Students come in' } },
      {
        type: 'entry',
        time: '14:18',
        until: '14:33',
        what: { fr: 'Récréation', en: 'Recess' },
        exception: { day: { fr: 'Mercredi', en: 'Wednesday' }, text: { fr: 'Aucune', en: 'None' } },
      },
      {
        type: 'entry',
        time: '15:35',
        what: { fr: 'Fin des cours', en: 'End of classes' },
        exception: { day: { fr: 'Mercredi', en: 'Wednesday' }, time: '14:30' },
      },
    ],
  },
]

/**
 * Format a schedule entry's time, or time range, for a language:
 * fr "10 h 30 à 10 h 45", en "10:30–10:45 a.m."
 * @param {{ time: string, until?: string }} entry
 * @param {string} locale 'fr' or 'en'
 * @returns {string}
 */
export function formatScheduleTime ({ time, until }, locale) {
  const parse = hhmm => hhmm.split(':').map(Number)

  if (locale === 'fr') {
    const fr = hhmm => {
      const [h, m] = parse(hhmm)
      return `${h} h ${String(m).padStart(2, '0')}`
    }
    return until ? `${fr(time)} à ${fr(until)}` : fr(time)
  }

  const clock = hhmm => {
    const [h, m] = parse(hhmm)
    return `${h % 12 || 12}:${String(m).padStart(2, '0')}`
  }
  const meridiem = hhmm => parse(hhmm)[0] < 12 ? 'a.m.' : 'p.m.'
  if (!until) {
    return `${clock(time)} ${meridiem(time)}`
  }
  if (meridiem(time) === meridiem(until)) {
    return `${clock(time)}–${clock(until)} ${meridiem(until)}`
  }
  return `${clock(time)} ${meridiem(time)} – ${clock(until)} ${meridiem(until)}`
}

/**
 * Get full school address as string
 * @returns {string} Formatted school address
 */
export function getSchoolAddress () {
  return `${SCHOOL_LOCATION.address}, ${SCHOOL_LOCATION.city}, ${SCHOOL_LOCATION.province} ${SCHOOL_LOCATION.postal_code}`
}
