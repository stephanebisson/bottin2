import { describe, expect, test } from 'vitest'
import { diffFields } from './fieldDiff.js'

describe('diffFields', () => {
  test('nothing changed', () => {
    expect(diffFields({ a: 1, m: { b: [1, 2] } }, { a: 1, m: { b: [1, 2] } })).toEqual([])
  })

  test('walks into maps and reports each changed field by path', () => {
    const before = { title: 'A', attendance: { responses: { stu_1: { option: 'o1' } } } }
    const after = { title: 'A', attendance: { responses: { stu_1: { option: 'o2' }, stu_2: { option: 'o1' } } } }
    expect(diffFields(before, after)).toEqual([
      { path: ['attendance', 'responses', 'stu_1', 'option'], value: 'o2', deleted: false },
      { path: ['attendance', 'responses', 'stu_2'], value: { option: 'o1' }, deleted: false },
    ])
  })

  test('reports removed fields as deleted', () => {
    expect(diffFields({ a: 1, b: 2 }, { a: 1 })).toEqual([{ path: ['b'], value: undefined, deleted: true }])
  })

  test('a map replaced by a value, or arrays, are single values', () => {
    expect(diffFields({ m: { x: 1 } }, { m: null })).toEqual([{ path: ['m'], value: null, deleted: false }])
    expect(diffFields({ ids: ['A'] }, { ids: ['A', 'B'] })).toEqual([{ path: ['ids'], value: ['A', 'B'], deleted: false }])
  })

  test('compares dates and Timestamps by time', () => {
    const timestamp = { toMillis: () => Date.parse('2027-02-08T00:00:00Z') }
    expect(diffFields({ at: timestamp }, { at: new Date('2027-02-08T00:00:00Z') })).toEqual([])
    expect(diffFields({ at: timestamp }, { at: new Date('2027-02-09T00:00:00Z') })).toHaveLength(1)
  })
})
