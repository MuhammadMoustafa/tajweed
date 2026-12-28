import { describe, expect, it } from 'vitest'
import { getVerseMarkup } from '../data/quran'
import { HEAVY_LETTERS } from '../animations/HeavyLight'
import { segmentsToLetters } from '../tajweed/graphemes'
import { type ArabicLetter, writesLetter } from '../tajweed/letters'
import { applyMarks, type Mark } from '../tajweed/marks'
import { parseTajweed } from '../tajweed/parse'
import { heavyLight } from './heavy-light'
import type { VerseKey } from './types'

const alifSection = heavyLight.sections.find((s) => s.heading?.en === 'Alif: heavy or light')!

/** The letters of a verse that the lesson colors as heavy or light once `marks` are applied, in order. */
function coloredLetters(verseKey: VerseKey, marks: Mark[] = []) {
  const { segments } = parseTajweed(getVerseMarkup(verseKey) ?? '')
  return segmentsToLetters(applyMarks(segments, marks)).filter((l) => l.rule === 'tafkheem' || l.rule === 'tarqeeq')
}

describe('heavy-light lesson', () => {
  it('colors only heavy letters as tafkheem and only light letters as tarqeeq in its own examples', () => {
    for (const example of heavyLight.examples) {
      const segments = applyMarks(parseTajweed(getVerseMarkup(example.verseKey) ?? '').segments, example.marks ?? [])
      const heavy = segments.filter((s) => s.rule === 'tafkheem')
      const light = segments.filter((s) => s.rule === 'tarqeeq')
      expect(heavy.length, example.verseKey).toBeGreaterThan(0)
      expect(light.length, example.verseKey).toBeGreaterThan(0)
      for (const s of heavy) expect(HEAVY_LETTERS.some((l) => s.text.includes(l)), s.text).toBe(true)
      for (const s of light) expect(HEAVY_LETTERS.some((l) => s.text.includes(l)), s.text).toBe(false)
    }
  })

  it('colors each alif section example by its weight, the ra example on the alif alone', () => {
    const examples = alifSection.examples!
    expect(examples.map((e) => e.verseKey)).toEqual(['1:7', '1:7', '1:4', '1:7'])
    const expected: { rule: 'tafkheem' | 'tarqeeq'; before?: ArabicLetter }[] = [
      { rule: 'tafkheem', before: 'ض' },
      // Ra has its own lesson next, so only the alif is colored.
      { rule: 'tafkheem' },
      { rule: 'tarqeeq', before: 'م' },
      { rule: 'tarqeeq', before: 'ل' },
    ]
    examples.forEach((example, i) => {
      const colored = coloredLetters(example.verseKey, example.marks)
      const { rule, before } = expected[i]
      expect(colored.map((l) => l.rule), example.verseKey).toEqual(before ? [rule, rule] : [rule])
      if (before) expect(writesLetter(colored[0].text, before), example.verseKey).toBe(true)
      expect(/[\u0622\u0627\u0670\u0672]/u.test(colored.at(-1)!.text), example.verseKey).toBe(true)
    })
  })

  it('leaves Tuhfa uncovered and cites the Jazariyya', () => {
    expect(heavyLight.mutoon?.tuhfa).toBe('not-covered')
    expect(heavyLight.mutoon?.jazariyya).not.toBe('not-covered')
  })
})
