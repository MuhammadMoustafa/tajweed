import { describe, expect, it } from 'vitest'
import { ANIMATIONS } from '../animations'
import { getVerseMarkup } from '../data/quran'
import type { Bilingual } from '../i18n/bilingual'
import { LESSONS, allExamples } from './index'
import { verseWordTexts } from './quiz'
import { wordRefParts } from './wordRefs'
import type { VerseKey } from './types'

interface Found {
  where: string
  text: Bilingual
}

/** Every bilingual string under `value`, with the path to it. */
function bilinguals(value: unknown, where: string): Found[] {
  if (!value || typeof value !== 'object') return []
  if ('ar' in value && typeof value.ar === 'string') return [{ where, text: value as Bilingual }]
  return Object.entries(value).flatMap(([key, child]) => bilinguals(child, `${where}.${key}`))
}

const CAPTIONS = Object.entries(ANIMATIONS).flatMap(([id, clip]) =>
  clip.steps.flatMap((step, i) => bilinguals(step.caption, `${id}.steps.${i}.caption`)),
)
const ALL_STRINGS = [...LESSONS.flatMap((lesson) => bilinguals(lesson, lesson.id)), ...CAPTIONS]
/** These clips draw two made-up words of single letters: no ayah whose word could be shown. */
const DRAWN_WORDS = /^idgham-(ghunnah|wo-ghunnah)\./

/** The strings shown through WordedText, with the ayah a bare `{w5}` in them is about. */
const WORDED: (Found & { verseKey?: VerseKey })[] = [
  ...LESSONS.flatMap((lesson) => [
    ...allExamples(lesson).flatMap(({ verseKey, note, points }) =>
      [note, ...(points ?? []).map((p) => p.text)].map((text) => ({ where: `${lesson.id} ${verseKey}`, text, verseKey })),
    ),
    ...(lesson.quiz ?? []).flatMap((q) =>
      bilinguals(q.kind === 'choice' ? [q.prompt, q.explanation] : [], `${lesson.id} quiz`),
    ),
  ]),
  ...CAPTIONS,
]

const EN_ORDINAL = '(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|last|\\w+(teen|tie)th)'
const AR_ORDINAL = '(أولى|ثانية|ثالثة|رابعة|خامسة|سادسة|سابعة|ثامنة|تاسعة|عاشرة|حادية|عشرين|ثلاثين|أخيرة|أخيرتين)'
/** A word named by where it stands, in either language. */
const BY_POSITION = {
  en: new RegExp(`\\b${EN_ORDINAL}( two| shown)? words?\\b|\\bword ${EN_ORDINAL}\\b`, 'i'),
  ar: new RegExp(`(الكلمة|الكلمتين|الكلمات) (ال${AR_ORDINAL}|الأول)|أول كلمة`),
}

describe('words a lesson string names (wordRefs.ts)', () => {
  it('names no word by its position', () => {
    const named = ALL_STRINGS.filter(({ where }) => !DRAWN_WORDS.test(where)).filter(({ text }) => BY_POSITION.en.test(text.en) || BY_POSITION.ar.test(text.ar))
    expect(named.map((s) => `${s.where}: ${s.text.en}`)).toEqual([])
  })

  it('resolves every reference in its ayah, the same words in both languages', () => {
    const wordsIn = (text: string, verseKey?: VerseKey) =>
      wordRefParts(text, verseKey).flatMap((part) => ('word' in part ? [part.word] : []))
    let resolved = 0
    for (const { where, text, verseKey } of WORDED) {
      const en = wordsIn(text.en, verseKey)
      expect([...wordsIn(text.ar, verseKey)].sort(), where).toEqual([...en].sort())
      resolved += en.length
    }
    expect(resolved).toBeGreaterThan(0)
  })

  it('writes references only where they are rendered, and none that is misspelled', () => {
    const braces = (strings: Found[]) => strings.flatMap(({ text }) => (text.ar + text.en).match(/\{[^}]*\}/g) ?? [])
    expect(braces(ALL_STRINGS).sort()).toEqual(braces(WORDED).sort())
    for (const { text, verseKey } of WORDED) {
      for (const part of [...wordRefParts(text.ar, verseKey), ...wordRefParts(text.en, verseKey)]) {
        if ('text' in part) expect(part.text).not.toMatch(/[{}]/)
      }
    }
  })

  it('reads a word by position or as the last one, from its own ayah or a named one', () => {
    const words = verseWordTexts(getVerseMarkup('110:3')!)
    expect(wordRefParts('a {w5} b {last}', '110:3')).toEqual([{ text: 'a ' }, { word: words[4] }, { text: ' b ' }, { word: words.at(-1) }])
    expect(wordRefParts('{w1@110:3}')).toEqual([{ word: words[0] }])
  })

  it('rejects a word the ayah does not have, and a reference with no ayah', () => {
    expect(() => wordRefParts('{w30}', '110:3')).toThrow(/no word/)
    expect(() => wordRefParts('{w1}')).toThrow(/no word/)
  })
})
