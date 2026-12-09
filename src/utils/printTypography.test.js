import { describe, expect, test } from 'vitest'
import { curlApostrophes } from './printTypography.js'

describe('curlApostrophes', () => {
  test('turns every straight apostrophe into a typographic one', () => {
    expect(curlApostrophes('Conseil d\'établissement de l\'école')).toBe('Conseil d’établissement de l’école')
    expect(curlApostrophes('D\'Amour')).toBe('D’Amour')
  })

  test('leaves text without apostrophes as is', () => {
    expect(curlApostrophes('Fondation')).toBe('Fondation')
  })

  test('leaves emails and web addresses alone', () => {
    expect(curlApostrophes('o\'neil@example.com')).toBe('o\'neil@example.com')
    expect(curlApostrophes('o\'neil@')).toBe('o\'neil@')
    expect(curlApostrophes('https://example.com/l\'ecole')).toBe('https://example.com/l\'ecole')
    expect(curlApostrophes('www.l\'ecole.ca')).toBe('www.l\'ecole.ca')
  })
})
