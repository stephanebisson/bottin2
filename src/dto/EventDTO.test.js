import { describe, expect, test } from 'vitest'
import { EventDTO, NOT_GOING } from './EventDTO.js'

const pedagogicalDay = {
  type: 'pedagogicalDay',
  startDate: '2027-02-14',
  details: {
    theme: ' Journée pirate ',
    activities: 'Chasse au trésor',
    daycare: {
      status: 'open',
      registration: {
        opensAt: new Date('2027-02-01T12:00:00Z'),
        closesAt: new Date('2027-02-08T04:59:00Z'),
        url: 'https://example.com/inscription',
      },
    },
  },
}

describe('EventDTO', () => {
  test('keeps fields it does not know, top-level and inside details and attendance', () => {
    const event = new EventDTO({
      ...pedagogicalDay,
      carpool: { seats: 3 },
      details: { ...pedagogicalDay.details, bus: 'Autobus 12' },
      attendance: { options: {}, responses: {}, waitlist: ['stu_1'] },
    })
    const data = event.toFirestore()
    expect(data.carpool).toEqual({ seats: 3 })
    expect(data.details.bus).toBe('Autobus 12')
    expect(data.attendance.waitlist).toEqual(['stu_1'])
  })

  test('round-trips an event of a type it does not know, details untouched', () => {
    const data = { type: 'bakeSale', startDate: '2027-05-01', details: { tables: 4, theme: 42 } }
    const event = new EventDTO(data)
    expect(event.isKnownType).toBe(false)
    expect(event.isValid()).toBe(true)
    expect(event.toFirestore().details).toEqual({ tables: 4, theme: 42 })
  })

  test('normalizes the details of a known type', () => {
    const event = new EventDTO(pedagogicalDay)
    expect(event.details.theme).toBe('Journée pirate')
    expect(event.isValid()).toBe(true)
  })

  test('defaults: one day, everyone, published', () => {
    const event = new EventDTO({ type: 'holiday', startDate: '2027-04-02' })
    expect(event.endDate).toBe('2027-04-02')
    expect(event.audience).toEqual({ type: 'all', ids: [] })
    expect(event.status).toBe('published')
    expect(event.isNoSchool).toBe(true)
  })

  test('derives the school year from the start date', () => {
    expect(new EventDTO({ type: 'holiday', startDate: '2027-02-14' }).schoolYear).toBe('2026-2027')
    expect(new EventDTO({ type: 'holiday', startDate: '2027-08-30' }).schoolYear).toBe('2027-2028')
    expect(new EventDTO({ type: 'holiday', startDate: '2027-08-30' }).toFirestore().schoolYear).toBe('2027-2028')
  })

  test('rejects an end date before the start date', () => {
    const event = new EventDTO({ type: 'holiday', startDate: '2027-03-05', endDate: '2027-03-01' })
    expect(event.getValidationErrors()).toContain('events.error.endDate')
  })

  test('rejects a sign-up window that closes before it opens, or a link that is not https', () => {
    const event = new EventDTO({
      ...pedagogicalDay,
      details: {
        daycare: {
          status: 'open',
          // eslint-disable-next-line unicorn/prefer-https -- the link the form must refuse
          registration: { opensAt: new Date('2027-02-08'), closesAt: new Date('2027-02-01'), url: 'http://example.com' },
        },
      },
    })
    expect(event.getValidationErrors()).toEqual(['events.error.registrationOrder', 'events.error.registrationUrl'])
  })

  test('drops the sign-up when the daycare is not open', () => {
    const event = new EventDTO({
      ...pedagogicalDay,
      details: { daycare: { ...pedagogicalDay.details.daycare, status: 'closed' } },
    })
    expect(event.details.daycare.registration).toBeNull()
    expect(event.isValid()).toBe(true)
  })

  test('reads Firestore Timestamps in the sign-up window', () => {
    const timestamp = date => ({ toDate: () => new Date(date), toMillis: () => new Date(date).getTime() })
    const event = new EventDTO({
      ...pedagogicalDay,
      details: {
        daycare: {
          status: 'open',
          registration: { opensAt: timestamp('2027-02-01'), closesAt: timestamp('2027-02-08'), url: 'https://example.com' },
        },
      },
    })
    expect(event.details.daycare.registration.closesAt).toEqual(new Date('2027-02-08'))
  })

  test('attendance options in order, answers and dismissals', () => {
    const event = new EventDTO({
      ...pedagogicalDay,
      attendance: {
        options: { o2: { label: 'Sortie', order: 2 }, o1: { label: 'École', order: 1 } },
        responses: { stu_1: { option: 'o2' }, stu_2: { option: NOT_GOING } },
      },
      dismissed: { parent_1: { daycareSignup: new Date() } },
    })
    expect(event.attendanceOptions.map(o => o.id)).toEqual(['o1', 'o2'])
    expect(event.responseOf('stu_1')).toBe('o2')
    expect(event.responseOf('stu_3')).toBeNull()
    expect(event.isDismissed('parent_1', 'daycareSignup')).toBe(true)
    expect(event.isDismissed('parent_1', 'noSchool')).toBe(false)
  })

  test('leaves creation and update metadata to the repository', () => {
    const data = new EventDTO({ ...pedagogicalDay, updatedBy: { uid: 'u1' }, createdAt: new Date() }).toFirestore()
    expect(data).not.toHaveProperty('updatedBy')
    expect(data).not.toHaveProperty('createdAt')
  })
})
