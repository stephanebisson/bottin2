import { EventDTO } from '@/dto/EventDTO'

/**
 * One activity event (class activity, library, atelier, matinée) from a creation form.
 * @param {object} fields - { type, title, date, audience, startTime, endTime, location, description, needs: [{ label, quantity }] }
 */
export function activityEvent ({ type, title = '', date, audience, startTime = '', endTime = '', location = '', description = '', needs = [] }) {
  return new EventDTO({
    type,
    title,
    startDate: date,
    endDate: date,
    audience,
    location,
    description,
    details: { startTime, endTime },
    needs: Object.fromEntries(needs.map(({ label, quantity }, index) => [`n${index + 1}`, {
      kind: 'people',
      label: label.trim(),
      quantity: Number(quantity),
      startTime: '',
      endTime: '',
      order: index + 1,
      commitments: {},
    }])),
  })
}

// Whether there is no school that day: a pedagogical day or a holiday that isn't cancelled
export function isNoSchoolDay (events, date) {
  return events.some(event => event.isNoSchool && !event.isCancelled && event.startDate <= date && event.endDate >= date)
}
