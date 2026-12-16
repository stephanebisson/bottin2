import { describe, expect, test } from 'vitest'
import { eventChanges } from './events.js'

describe('eventChanges', () => {
  test('each changed field with its old and new value, ignoring metadata', () => {
    const before = { title: 'A', updatedAt: 1, attendance: { responses: {} } }
    const after = { title: 'B', updatedAt: 2, attendance: { responses: { stu_1: { option: 'o1' } } } }
    expect(eventChanges(before, after)).toEqual([
      { path: ['title'], before: 'A', after: 'B' },
      { path: ['attendance', 'responses', 'stu_1'], before: null, after: { option: 'o1' } },
    ])
  })

  test('a removed field', () => {
    expect(eventChanges({ dismissed: { p1: { k: 1 } } }, { dismissed: {} }))
      .toEqual([{ path: ['dismissed', 'p1'], before: { k: 1 }, after: null }])
  })
})
