import { describe, expect, test } from 'vitest'
import { allTimetableSessions, overlaps, timetableSessions } from './timetable.js'

// Tuesdays from 2027-01-05 to 2027-02-02: five weeks
const school = { first: '2027-01-04', last: '2027-02-05' }

function slot (fields = {}) {
  return { weekday: 2, startTime: '10:15', endTime: '11:30', classes: ['A'], adjustments: {}, ...fields }
}

const summary = sessions => sessions.map(session => `${session.date} ${session.classLetter}`)

describe('timetableSessions', () => {
  test('a slot with one class runs every week on its weekday, from the first to the last day of school', () => {
    expect(summary(timetableSessions(slot(), school))).toEqual([
      '2027-01-05 A', '2027-01-12 A', '2027-01-19 A', '2027-01-26 A', '2027-02-02 A',
    ])
  })

  test('classes take turns', () => {
    expect(summary(timetableSessions(slot({ classes: ['A', 'B'] }), school))).toEqual([
      '2027-01-05 A', '2027-01-12 B', '2027-01-19 A', '2027-01-26 B', '2027-02-02 A',
    ])
  })

  test('a no-school day skips the week and the class loses its turn', () => {
    const isNoSchool = date => date === '2027-01-12'
    expect(summary(timetableSessions(slot({ classes: ['A', 'B'] }), { ...school, isNoSchool }))).toEqual([
      '2027-01-05 A', '2027-01-19 A', '2027-01-26 B', '2027-02-02 A',
    ])
  })

  test('cancelled: the class loses its turn', () => {
    const adjustments = { '2027-01-12': { kind: 'cancelled' } }
    expect(summary(timetableSessions(slot({ classes: ['A', 'B'], adjustments }), school))).toEqual([
      '2027-01-05 A', '2027-01-19 A', '2027-01-26 B', '2027-02-02 A',
    ])
  })

  test('postponed: the class goes the next week and the rest of the year shifts', () => {
    const adjustments = { '2027-01-12': { kind: 'postponed' } }
    expect(summary(timetableSessions(slot({ classes: ['A', 'B'], adjustments }), school))).toEqual([
      '2027-01-05 A', '2027-01-19 B', '2027-01-26 A', '2027-02-02 B',
    ])
  })

  test('a no-school day can be postponed instead of lost', () => {
    const isNoSchool = date => date === '2027-01-12'
    const adjustments = { '2027-01-12': { kind: 'postponed' } }
    expect(summary(timetableSessions(slot({ classes: ['A', 'B'], adjustments }), { ...school, isNoSchool }))).toEqual([
      '2027-01-05 A', '2027-01-19 B', '2027-01-26 A', '2027-02-02 B',
    ])
  })

  test('moved: the same class on another date and times, the rotation unchanged', () => {
    const adjustments = { '2027-01-12': { kind: 'moved', date: '2027-01-14', startTime: '13:10', endTime: '14:00' } }
    const sessions = timetableSessions(slot({ classes: ['A', 'B'], adjustments }), school)
    expect(summary(sessions)).toEqual([
      '2027-01-05 A', '2027-01-14 B', '2027-01-19 A', '2027-01-26 B', '2027-02-02 A',
    ])
    expect(sessions[1]).toMatchObject({ startTime: '13:10', endTime: '14:00', adjustedFrom: '2027-01-12' })
  })

  test('moved to other times only keeps the date', () => {
    const adjustments = { '2027-01-12': { kind: 'moved', startTime: '08:30' } }
    const [, moved] = timetableSessions(slot({ adjustments }), school)
    expect(moved).toMatchObject({ date: '2027-01-12', startTime: '08:30', endTime: '11:30' })
  })

  test('nothing until the first and last day of school are set, or with no class', () => {
    expect(timetableSessions(slot(), { first: '', last: '' })).toEqual([])
    expect(timetableSessions(slot({ classes: [] }), school)).toEqual([])
  })
})

describe('allTimetableSessions', () => {
  test('sorted by date then time', () => {
    const sessions = allTimetableSessions([
      slot({ startTime: '13:10', endTime: '14:00', classes: ['B'] }),
      slot({ weekday: 1, classes: ['C'] }),
      slot(),
    ], { first: '2027-01-04', last: '2027-01-05' })
    expect(sessions.map(s => `${s.date} ${s.startTime} ${s.classLetter}`)).toEqual([
      '2027-01-04 10:15 C', '2027-01-05 10:15 A', '2027-01-05 13:10 B',
    ])
  })
})

describe('overlaps', () => {
  test('same weekday and overlapping times only', () => {
    expect(overlaps(slot(), slot({ startTime: '11:00', endTime: '12:00' }))).toBe(true)
    expect(overlaps(slot(), slot({ startTime: '11:30', endTime: '12:00' }))).toBe(false)
    expect(overlaps(slot(), slot({ weekday: 3 }))).toBe(false)
  })
})
