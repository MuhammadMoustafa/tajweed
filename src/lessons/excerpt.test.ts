import { describe, expect, it } from 'vitest'
import { getVerseMarkup, getWord } from '../data/quran'
import { wordsAudioSpan } from '../animations/player/audio'
import { LESSONS, examplesWithRules, excerptWordKeys } from './index'
import { exampleExcerpt, LONG_AYAH_WORDS, verseWordTexts } from './quiz'
import type { WordKey } from './types'

const markupOf = (key: string) => getVerseMarkup(key as `${number}:${number}`)

/** Every lesson example that is not a whole-surah practice lesson (those are shown whole by design). */
const EXAMPLES = LESSONS.filter((l) => !l.quizOnItsSurahs).flatMap((lesson) =>
  examplesWithRules(lesson).map(({ example, highlight }) => ({ lesson: lesson.id, example, highlight })),
)

describe('lesson example excerpts (src/lessons/quiz.ts exampleExcerpt)', () => {
  it.each(EXAMPLES.map((e) => [`${e.lesson} ${e.example.verseKey}`, e] as const))(
    '%s: a long ayah is an excerpt, or says why it is shown whole',
    (_name, { example, highlight }) => {
      const markup = markupOf(example.verseKey)!
      const excerpt = exampleExcerpt(markup, highlight, example)
      if (verseWordTexts(markup).length < LONG_AYAH_WORDS) {
        expect(example.wholeAyah, `${example.verseKey} is short: no reason needed`).toBeUndefined()
        return
      }
      if (excerpt === undefined) expect(example.wholeAyah, `${example.verseKey} is long and whole: give a reason`).toBeTruthy()
      else expect(example.wholeAyah, `${example.verseKey} is excerpted: no whole-ayah reason`).toBeUndefined()
    },
  )

  it.each(EXAMPLES.map((e) => [`${e.lesson} ${e.example.verseKey}`, e] as const))(
    '%s: every shown word is fetched and is that word of the ayah',
    (_name, { example, highlight }) => {
      const markup = markupOf(example.verseKey)!
      const excerpt = exampleExcerpt(markup, highlight, example)
      if (!excerpt) return
      const texts = verseWordTexts(markup)
      expect(excerpt.positions.length).toBeGreaterThan(0)
      for (const position of excerpt.positions) {
        const key = `${example.verseKey}:${position}` as WordKey
        expect(getWord(key), `${key}: run npm run fetch-quran`).toBeDefined()
        expect(getWord(key)!.text).toBe(texts[position - 1])
      }
    },
  )

  it.each(EXAMPLES.map((e) => [`${e.lesson} ${e.example.verseKey}`, e] as const))(
    '%s: the note of an excerpt that starts later in the ayah counts no words from its start',
    (_name, { example, highlight }) => {
      const excerpt = exampleExcerpt(markupOf(example.verseKey)!, highlight, example)
      if (!excerpt || excerpt.positions[0] === 1) return
      expect(example.note.en).not.toMatch(/\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|\w+(teen|tie)th|tenth) word\b(?! shown)/i)
      expect(example.note.ar).not.toMatch(/الكلمة (الأولى|الثانية|الثالثة|الرابعة|الخامسة|السادسة|السابعة|الثامنة|التاسعة|العاشرة|الثلاثين)/)
    },
  )

  it('fetches exactly the words the excerpts show', () => {
    const keys = excerptWordKeys(markupOf)
    expect(keys.length).toBeGreaterThan(0)
    for (const key of keys) expect(getWord(key), `${key}: run npm run fetch-quran`).toBeDefined()
  })

  it('shows one word either side of a single colored word, the colored word centred', () => {
    // 12:11 (imalah lesson): the colored letter is in the sixth word of eleven.
    const example = { verseKey: '12:11' as const, note: { ar: '', en: '' }, marks: [{ word: 6, letter: 3, rule: 'hafs_special' as const }] }
    expect(exampleExcerpt(markupOf('12:11')!, ['hafs_special'], example)?.positions).toEqual([5, 6, 7])
  })

  it('counts only words, not a hizb sign standing alone (11:41 shows words 5 to 7)', () => {
    const example = { verseKey: '11:41' as const, note: { ar: '', en: '' }, marks: [{ word: 7, letter: 3, rule: 'hafs_special' as const }] }
    const excerpt = exampleExcerpt(markupOf('11:41')!, ['hafs_special'], example)
    expect(excerpt?.positions).toEqual([5, 6, 7])
  })

  it('shows a short ayah whole', () => {
    expect(exampleExcerpt(markupOf('1:1')!, ['madda_normal'], {})).toBeUndefined()
  })

  it('leaves a long ayah whole when its colored letters are far apart', () => {
    // 2:208: hamzat al-wasl from word 2 to word 11, more than the words a single excerpt holds.
    expect(exampleExcerpt(markupOf('2:208')!, ['ham_wasl'], {})).toBeUndefined()
  })

  it('shows the explicit excerpt range it is given', () => {
    expect(exampleExcerpt(markupOf('27:22')!, ['tafkheem'], { excerpt: { from: 4, to: 6 } })?.positions).toEqual([4, 5, 6])
  })

  it('rejects an explicit range outside the ayah', () => {
    expect(() => exampleExcerpt(markupOf('12:11')!, [], { excerpt: { from: 5, to: 12 } })).toThrow(/outside the ayah/)
  })
})

describe('excerpt audio (wordsAudioSpan)', () => {
  it('spans the first shown word to the last, in the ayah file', () => {
    const keys = ['11:41:5', '11:41:6', '11:41:7'] as WordKey[]
    const span = wordsAudioSpan(keys)
    expect(span).toBeDefined()
    expect(span!.start).toBe(getWord(keys[0])!.audio.start)
    expect(span!.end).toBe(getWord(keys[2])!.audio.end)
    expect(span!.url).toBe(getWord(keys[0])!.audio.url)
  })

  it('is undefined for a word with no data', () => {
    expect(wordsAudioSpan(['1:1:1', '999:1:1'] as WordKey[])).toBeUndefined()
  })
})
