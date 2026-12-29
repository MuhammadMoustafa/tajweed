import { describe, expect, it } from 'vitest'
import { getVerseMarkup } from '../data/quran'
import { writesLetter } from '../tajweed/letters'
import { applyMarks } from '../tajweed/marks'
import { parseTajweed } from '../tajweed/parse'
import { ra } from './ra'
import { allExamples } from './index'
import { verseLetters } from './quiz'

const KASRA = '\u0650'

describe('ra lesson', () => {
  it('marks only ra letters, heavy or light, in every example', () => {
    for (const example of allExamples(ra)) {
      const segments = applyMarks(parseTajweed(getVerseMarkup(example.verseKey) ?? '').segments, example.marks ?? [])
      const marked = segments.filter((s) => s.rule === 'tafkheem' || s.rule === 'tarqeeq')
      expect(marked.length, example.verseKey).toBeGreaterThan(0)
      for (const s of marked) expect(s.text.startsWith('\u0631'), `${example.verseKey}: ${s.text}`).toBe(true)
    }
  })

  it('marks every ra of every example verse, so each one the learner sees is explained', () => {
    for (const example of allExamples(ra)) {
      const ras = verseLetters(getVerseMarkup(example.verseKey)!, example.marks).filter((l) => writesLetter(l.text, 'ر'))
      expect(ras.map((l) => l.rule === 'tafkheem' || l.rule === 'tarqeeq'), example.verseKey).not.toContain(false)
      expect(example.marks, example.verseKey).toHaveLength(ras.length)
    }
  })

  it('explains the ras of a verse in the order they come, in both languages', () => {
    const ORDINALS = {
      en: ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'],
      ar: ['الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة', 'الثامنة'],
    }
    const PATTERNS = { en: /(\w+) word/g, ar: /الكلمة ([\u0621-\u064A]+)/g }
    // Only ordinals count: "the same word" names no position.
    for (const example of allExamples(ra).filter((e) => e.marks!.length > 1)) {
      const words = example.marks!.map((m) => m.word)
      expect(words, example.verseKey).toEqual([...words].sort((a, b) => a - b))
      for (const locale of ['en', 'ar'] as const) {
        const named = [...example.note[locale].matchAll(PATTERNS[locale])].map((m) => ORDINALS[locale].indexOf(m[1]) + 1).filter((n) => n > 0)
        expect(named, `${example.verseKey} ${locale}`).toEqual(words)
      }
    }
  })

  it('never calls a ra with a fatha light, nor one with a kasra heavy unless it has a sukun', () => {
    for (const example of allExamples(ra)) {
      const segments = applyMarks(parseTajweed(getVerseMarkup(example.verseKey) ?? '').segments, example.marks ?? [])
      for (const s of segments) {
        if (s.rule === 'tarqeeq') expect(s.text, example.verseKey).not.toContain('َ')
        // A heavy ra with a written kasra is only a ra at the end of an ayah where you stop.
        if (s.rule === 'tafkheem' && s.text.includes(KASRA)) expect(['97:1', '103:1'], example.verseKey).toContain(example.verseKey)
      }
    }
  })

  it('covers both heavy and light ras across the examples', () => {
    const rules = allExamples(ra).flatMap((e) => e.marks ?? []).map((m) => m.rule)
    expect(rules).toContain('tafkheem')
    expect(rules).toContain('tarqeeq')
  })

  it('leaves Tuhfa uncovered and cites the Jazariyya chapter on the ra', () => {
    expect(ra.mutoon?.tuhfa).toBe('not-covered')
    expect(ra.mutoon?.jazariyya).not.toBe('not-covered')
  })

  it('has a clip per teaching section', () => {
    expect(ra.sections.filter((s) => s.animation).map((s) => s.animation)).toEqual(['ra-vowel', 'ra-sakinah', 'ra-waqf'])
  })
})
