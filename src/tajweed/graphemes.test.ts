import { describe, expect, it } from 'vitest'
import { colorableText, segmentsToLetters, splitGraphemes } from './graphemes'

describe('splitGraphemes', () => {
  it('keeps a base letter joined with its harakat as one grapheme', () => {
    // "لَّ" = lam + shadda + fatha, one grapheme cluster.
    const graphemes = splitGraphemes('لَّهُ')
    expect(graphemes.map((g) => g.segment)).toEqual(['لَّ', 'هُ'])
  })
})

describe('colorableText', () => {
  // A meem with a fatha and the small alif written on it: letters, not Quran text.
  it('puts a word joiner before a small letter that starts a span, after its other marks', () => {
    expect(colorableText('\u0670\u0653')).toBe('\u2060\u0670\u0653')
    expect(colorableText('\u064E\u0670')).toBe('\u064E\u2060\u0670')
  })

  it('leaves a span that holds the letter itself, or no small letter, as it is', () => {
    for (const text of ['\u0645\u064E\u0670', '\u064E\u0645', '\u0627']) expect(colorableText(text)).toBe(text)
  })
})

describe('segmentsToLetters', () => {
  it('gives a letter with no rule of its own the rule of the small alif written on it', () => {
    const segments = [{ text: '\u0645\u064E' }, { text: '\u0670', rule: 'madda_normal' as const }]
    expect(segmentsToLetters(segments)).toMatchObject([{ text: '\u0645\u064E\u0670', rule: 'madda_normal', segment: 1 }])
    const ruled = [{ text: '\u0645\u064E', rule: 'ghunnah' as const }, segments[1]]
    expect(segmentsToLetters(ruled)).toMatchObject([{ rule: 'ghunnah', segment: 0 }])
  })

  it('splits a segment into one entry per letter, inheriting its rule', () => {
    const letters = segmentsToLetters([{ text: 'قُلْ', rule: 'qalaqah' }])
    expect(letters.map((l) => l.text)).toEqual(['قُ', 'لْ'])
    expect(letters.every((l) => l.rule === 'qalaqah')).toBe(true)
  })

  it('flags spaces and gives them no tapIndex, while numbering letters around them', () => {
    const letters = segmentsToLetters([{ text: 'قُلْ هُوَ' }])
    expect(letters.map((l) => (l.isSpace ? 'space' : l.text))).toEqual(['قُ', 'لْ', 'space', 'هُ', 'وَ'])
    expect(letters.map((l) => l.tapIndex)).toEqual([0, 1, undefined, 2, 3])
  })

  it('keeps a letter and its harakat as a single tap target', () => {
    // "لَّ" (shadda+fatha) must be one entry, not split into lam / shadda / fatha.
    const letters = segmentsToLetters([{ text: 'لَّ', rule: 'tafkheem' }])
    expect(letters).toHaveLength(1)
    expect(letters[0].text).toBe('لَّ')
    expect(letters[0].tapIndex).toBe(0)
  })

  it('traces each letter back to the segment holding its base character', () => {
    // The 112:1 split below: the tanween sits in segment 2 but belongs to the د of segment 1.
    const letters = segmentsToLetters([{ text: 'أَحَ' }, { text: 'د', rule: 'qalaqah' }, { text: 'ٌ ' }])
    expect(letters.map((l) => l.segment)).toEqual([0, 0, 1, 2])
  })

  it('keeps a harakah the API left outside a tagged letter on that letter (112:1)', () => {
    // From quran.json 112:1: the API tags د but its tanween follows in the untagged segment.
    const letters = segmentsToLetters([{ text: 'أَحَ' }, { text: 'د', rule: 'qalaqah' }, { text: 'ٌ ' }])
    const dal = letters.find((l) => l.rule === 'qalaqah')
    expect(dal?.text).toBe('دٌ')
    expect(letters.filter((l) => !l.isSpace).map((l) => l.text)).toEqual(['أَ', 'حَ', 'دٌ'])
  })

  it('returns an empty list for no segments', () => {
    expect(segmentsToLetters([])).toEqual([])
  })
})
