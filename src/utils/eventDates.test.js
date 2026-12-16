import { describe, expect, test } from 'vitest'
import { daysBetween, describeDeadline, formatEventDates, isDateString, schoolYearOfDate } from './eventDates.js'

describe('eventDates', () => {
  test('isDateString', () => {
    expect(isDateString('2027-02-14')).toBe(true)
    expect(isDateString('2027-2-14')).toBe(false)
    expect(isDateString('')).toBe(false)
  })

  test('daysBetween', () => {
    expect(daysBetween('2027-02-28', '2027-03-01')).toBe(1)
    expect(daysBetween('2027-03-01', '2027-02-28')).toBe(-1)
  })

  test('schoolYearOfDate starts July 1', () => {
    expect(schoolYearOfDate('2027-06-30')).toBe('2026-2027')
    expect(schoolYearOfDate('2027-07-01')).toBe('2027-2028')
  })

  test('describeDeadline: hours when close, then today, tomorrow or a date (Montreal time)', () => {
    const now = new Date('2027-02-04T15:00:00Z') // 10:00 in Montreal
    expect(describeDeadline(new Date('2027-02-04T20:00:00Z'), now).when).toBe('hours')
    expect(describeDeadline(new Date('2027-02-04T20:00:00Z'), now).value).toBe(5)
    expect(describeDeadline(new Date('2027-02-05T04:59:00Z'), now)).toEqual({ when: 'today', value: '23 h 59' })
    expect(describeDeadline(new Date('2027-02-06T04:59:00Z'), now).when).toBe('tomorrow')
    expect(describeDeadline(new Date('2027-02-09T04:59:00Z'), now).when).toBe('date')
  })
})

describe('formatEventDates', () => {
  const event = (startDate, endDate) => ({ startDate, endDate, isMultiDay: startDate !== endDate })

  test('French: 1er, the month once when both days share it', () => {
    expect(formatEventDates(event('2027-01-01', '2027-01-01'))).toBe('vendredi 1er janvier')
    expect(formatEventDates(event('2026-12-18', '2026-12-19'))).toBe('du 18 au 19 décembre')
    expect(formatEventDates(event('2026-12-21', '2027-01-01'))).toBe('du 21 décembre au 1er janvier')
  })

  test('English', () => {
    expect(formatEventDates(event('2026-12-21', '2027-01-01'), 'en')).toBe('December 21 to January 1')
  })
})
