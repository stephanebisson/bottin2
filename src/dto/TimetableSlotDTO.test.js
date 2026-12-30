import { describe, expect, test } from 'vitest'
import { TimetableSlotDTO } from './TimetableSlotDTO.js'

const valid = {
  subject: 'english',
  weekday: 2,
  startTime: '10:15',
  endTime: '11:30',
  classes: ['A', 'B'],
  schoolYear: '2026-2027',
}

describe('TimetableSlotDTO', () => {
  test('a complete slot is valid', () => {
    const slot = new TimetableSlotDTO(valid)
    expect(slot.getValidationErrors()).toEqual([])
    expect(slot.isRotation).toBe(true)
    expect(slot.subjectColor).toBe('blue')
  })

  test('names what is missing or wrong', () => {
    expect(new TimetableSlotDTO({}).getValidationErrors()).toEqual([
      'timetable.error.subject',
      'timetable.error.weekday',
      'timetable.error.times',
      'timetable.error.classes',
      'timetable.error.schoolYear',
    ])
    expect(new TimetableSlotDTO({ ...valid, weekday: 6 }).getValidationErrors()).toEqual(['timetable.error.weekday'])
    expect(new TimetableSlotDTO({ ...valid, endTime: '10:00' }).getValidationErrors()).toEqual(['timetable.error.timeOrder'])
    expect(new TimetableSlotDTO({ ...valid, startTime: '9:00' }).getValidationErrors()).toEqual(['timetable.error.times'])
  })

  test('keeps fields it does not know', () => {
    const slot = new TimetableSlotDTO({ ...valid, room: 'Gymnase' })
    expect(slot.toFirestore().room).toBe('Gymnase')
    expect(slot.withUpdates({ startTime: '10:30' }).toFirestore()).toMatchObject({ room: 'Gymnase', startTime: '10:30' })
  })

  test('reads adjustments, dropping those it cannot', () => {
    const slot = new TimetableSlotDTO({
      ...valid,
      adjustments: {
        '2027-01-12': { kind: 'cancelled', note: 'x' },
        '2027-01-19': { kind: 'moved', date: '2027-01-21', startTime: '13:10', endTime: 'soon' },
        '2027-01-26': { kind: 'swapped' },
        'someday': { kind: 'cancelled' },
      },
    })
    expect(slot.adjustments).toEqual({
      '2027-01-12': { kind: 'cancelled' },
      '2027-01-19': { kind: 'moved', date: '2027-01-21', startTime: '13:10', endTime: null },
    })
  })
})
