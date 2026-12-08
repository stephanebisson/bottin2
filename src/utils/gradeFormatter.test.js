import { describe, expect, it } from 'vitest'
import { formatGradeLevelCompact, splitOrdinals } from './gradeFormatter'

describe('formatGradeLevelCompact', () => {
  it('uses 1re for grade 1 and e for the others', () => {
    expect(formatGradeLevelCompact(1)).toBe('1re')
    expect(formatGradeLevelCompact('1')).toBe('1re')
    expect(formatGradeLevelCompact(4)).toBe('4e')
  })

  it('returns empty text for an unknown level', () => {
    expect(formatGradeLevelCompact(null)).toBe('')
    expect(formatGradeLevelCompact('Unknown')).toBe('')
  })
})

describe('splitOrdinals', () => {
  it('raises the suffixes of a staff title', () => {
    expect(splitOrdinals('1re-2e (171-271)')).toEqual([
      { text: '1', sup: false },
      { text: 're', sup: true },
      { text: '-2', sup: false },
      { text: 'e', sup: true },
      { text: ' (171-271)', sup: false },
    ])
  })

  it('raises the suffix of a formatted level', () => {
    expect(splitOrdinals('3e année')).toEqual([
      { text: '3', sup: false },
      { text: 'e', sup: true },
      { text: ' année', sup: false },
    ])
  })

  it('leaves text without ordinals alone', () => {
    expect(splitOrdinals('571-671 (dîner)')).toEqual([{ text: '571-671 (dîner)', sup: false }])
    expect(splitOrdinals('1st grade')).toEqual([{ text: '1st grade', sup: false }])
  })

  it('ignores digits and letters inside a word', () => {
    expect(splitOrdinals('jean2e@exemple.com')).toEqual([{ text: 'jean2e@exemple.com', sup: false }])
    expect(splitOrdinals('2emploi')).toEqual([{ text: '2emploi', sup: false }])
  })

  it('returns no segments for empty text', () => {
    expect(splitOrdinals('')).toEqual([])
    expect(splitOrdinals(null)).toEqual([])
  })
})
