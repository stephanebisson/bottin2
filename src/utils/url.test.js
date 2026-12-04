import { describe, expect, test } from 'vitest'
import { safeRedirectPath } from './url.js'

describe('safeRedirectPath', () => {
  test.each([
    ['/committees', '/committees'],
    ['/classes?class=A#top', '/classes?class=A#top'],
    ['/admin/parents', '/admin/parents'],
    ['/', '/'],
  ])('keeps the in-app path %s', (input, expected) => {
    expect(safeRedirectPath(input)).toBe(expected)
  })

  test.each([
    [undefined],
    [null],
    [''],
    [['/committees']],
    ['committees'],
    ['https://example.com'],
    ['//example.com'],
    [String.raw`/\example.com`],
    ['javascript:alert(1)'],
    ['/auth'],
    ['/auth?redirect=/staff'],
  ])('falls back to home for %j', input => {
    expect(safeRedirectPath(input)).toBe('/')
  })
})
