import { describe, expect, it } from 'vitest'
import { formatExtraLetters, tapVerdict } from './ui'

describe('tapVerdict', () => {
  it('says Correct! when every correct letter is found and nothing else is picked', () => {
    expect(tapVerdict('en', { found: 2, total: 2, extra: 0 })).toBe('Correct!')
    expect(tapVerdict('ar', { found: 2, total: 2, extra: 0 })).toBe('إجابة صحيحة!')
  })

  it('names what was found and the extra picks, with a full stop', () => {
    expect(tapVerdict('en', { found: 5, total: 6, extra: 1 })).toBe('Not correct: you found 5 of 6, and chose 1 extra letter.')
    expect(tapVerdict('ar', { found: 5, total: 6, extra: 1 })).toBe('إجابة غير صحيحة: وجدت ٥ من ٦، واخترت حرفًا زائدًا.')
  })

  it('leaves out the extra picks when there are none', () => {
    expect(tapVerdict('en', { found: 1, total: 2, extra: 0 })).toBe('Not correct: you found 1 of 2.')
    expect(tapVerdict('ar', { found: 1, total: 2, extra: 0 })).toBe('إجابة غير صحيحة: وجدت ١ من ٢.')
  })
})

describe('formatExtraLetters', () => {
  it('takes the English plural and the Arabic form for 1, 2, 3 to 10, and more', () => {
    expect(formatExtraLetters('en', 1)).toBe('1 extra letter')
    expect(formatExtraLetters('en', 3)).toBe('3 extra letters')
    expect(formatExtraLetters('ar', 1)).toBe('حرفًا زائدًا')
    expect(formatExtraLetters('ar', 2)).toBe('حرفين زائدين')
    expect(formatExtraLetters('ar', 7)).toBe('٧ أحرف زائدة')
    expect(formatExtraLetters('ar', 11)).toBe('١١ حرفًا زائدًا')
  })
})
