import { describe, expect, test } from 'vitest'
import { subjectTeacher } from './timetable.js'

const staff = [
  { id: 's1', group: 'EF', title: 'Anglais', fullName: 'Thouraya Skik' },
  { id: 's2', group: 'EF', title: ' éducation physique ', fullName: 'Hamid Meziani' },
  { id: 's3', group: 'SDG', title: 'Arts plastiques', fullName: 'Someone Else' },
]

describe('subjectTeacher', () => {
  test('the school\'s staff member with the subject\'s title, case and spaces aside', () => {
    expect(subjectTeacher('english', staff)?.id).toBe('s1')
    expect(subjectTeacher('physicalEducation', staff)?.id).toBe('s2')
  })

  test('none when no school staff member has the title, or for an unknown subject', () => {
    expect(subjectTeacher('visualArts', staff)).toBeNull()
    expect(subjectTeacher('music', staff)).toBeNull()
  })
})
