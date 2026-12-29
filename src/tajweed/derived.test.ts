import { describe, expect, it } from 'vitest'
import { getVerseMarkup } from '../data/quran'
import committedPool from '../data/quiz-pool.json'
import { allExamples, LESSONS } from '../lessons'
import { ruleRunLetters, verseLetters } from '../lessons/quiz'
import type { QuizPool } from '../quiz/pool'
import { askedMarkup, derivedMarks, isDerivedRule, maddKind, runsOn, TANWEEN, type DerivedRuleId } from './derived'
import { segmentsToLetters, splitGraphemes } from './graphemes'
import { applyMarks } from './marks'
import { leadingWords, parseTajweed } from './parse'

/** `word.letter` of every mark: positions only, so no Quran text is written here. */
const places = (verseKey: `${number}:${number}`, rule: DerivedRuleId) =>
  derivedMarks(getVerseMarkup(verseKey)!, rule)?.map((m) => `${m.word}.${m.letter}`)

const letterAt = (key: `${number}:${number}`, word: number, letter: number) =>
  splitGraphemes(parseTajweed(getVerseMarkup(key)!).segments.map((s) => s.text).join('').split(' ')[word - 1])[letter - 1].segment

/** A noon, or a letter carrying tanween. */
const isNoon = (letter: string) => letter.startsWith('\u0646') || TANWEEN.test(letter)

describe('derived heavy and light letters', () => {
  it('marks every heavy letter of 112:1: the qaf and the lam of Allah after a fatha', () => {
    expect(places('112:1', 'tafkheem')).toEqual(['1.1', '3.3'])
  })

  it('marks every other pronounced letter of 112:1 light, and neither the connecting hamza nor the merged lam', () => {
    expect(places('112:1', 'tarqeeq')).toEqual(['1.2', '2.1', '2.2', '3.4', '4.1', '4.2', '4.3'])
  })

  it('splits every letter of 112:1 that is pronounced between the two, with none in both', () => {
    const markup = getVerseMarkup('112:1')!
    const all = segmentsToLetters(parseTajweed(markup).segments).filter((l) => !l.isSpace)
    const marked = [...places('112:1', 'tafkheem')!, ...places('112:1', 'tarqeeq')!]
    expect(new Set(marked).size).toBe(marked.length)
    // All but the connecting hamza and the first lam of Allah.
    expect(marked).toHaveLength(all.length - 2)
  })

  it('refuses a verse with a ra, or one starting on a connecting hamza', () => {
    for (const rule of ['tafkheem', 'tarqeeq'] as const) {
      expect(places('108:1', rule), '108:1 has a ra').toBeUndefined()
      expect(places('1:6', rule), '1:6 starts on hamzat al-wasl').toBeUndefined()
    }
  })

  it('counts a madd letter after a light letter as light (112:3 has no heavy letter)', () => {
    const light = places('112:3', 'tarqeeq')!
    const letters = splitGraphemes(getVerseMarkup('112:3')!.replace(/<[^>]*>/g, '')).length
    expect(light.length).toBeGreaterThan(8)
    expect(light.length).toBeLessThan(letters)
    expect(places('112:3', 'tafkheem')).toBeUndefined()
  })
})

describe('derived izhar', () => {
  it('finds the noon or tanween letter only, inside a word, across two and after tanween', () => {
    expect(places('1:7', 'izhar')).toEqual(['3.2'])
    expect(places('96:2', 'izhar')).toEqual(['3.2'])
    expect(places('106:4', 'izhar')).toEqual(['6.2'])
    expect(places('101:11', 'izhar')).toEqual(['1.3'])
  })

  it('runs an ayah ending in tanween on into the next ayah, where one follows', () => {
    const next = getVerseMarkup('96:3')!
    const asked = (key: `${number}:${number}`) => askedMarkup('izhar', key, getVerseMarkup(key)!, getVerseMarkup)
    const { segments, nextStart } = parseTajweed(asked('96:2'))
    const text = segments.map((s) => s.text).join('')
    expect(text.slice(nextStart)).toBe(parseTajweed(leadingWords(next, 1)).segments.map((s) => s.text).join(''))
    // Before a hamzat al-wasl the tanween is not izhar, so the answer stays what it was.
    expect(derivedMarks(asked('96:2'), 'izhar')).toEqual(derivedMarks(getVerseMarkup('96:2')!, 'izhar'))
    // No next ayah (the surah's last), and no noon at the end.
    for (const key of ['101:11', '1:7'] as const) expect(asked(key)).toBe(getVerseMarkup(key))
    expect(askedMarkup('qalaqah', '96:2', getVerseMarkup('96:2')!, getVerseMarkup)).toBe(getVerseMarkup('96:2'))
  })

  it('shows the next ayah’s words until one does not end in a noon', () => {
    const pool = (committedPool as QuizPool).verses
    const asked = (key: `${number}:${number}`) => askedMarkup('izhar', key, pool[key], (k) => pool[k])
    const running = (committedPool as QuizPool).rules.izhar!.filter((key) => asked(key) !== pool[key])
    expect(running.length).toBeGreaterThan(0)
    for (const key of running) {
      const { segments, nextStart } = parseTajweed(asked(key))
      const words = segments.map((s) => s.text).join('').slice(nextStart)
      expect(runsOn(words), key).toBe(false)
    }
  })

  it('is none where the noons are all merged or hidden', () => {
    expect(places('97:1', 'izhar')).toBeUndefined()
  })

  it('marks every meem sakinah that is read clearly, not only one', () => {
    // 105:2 has two, 1:7 three.
    expect(places('105:2', 'izhar_shafawi')).toHaveLength(2)
    expect(places('1:7', 'izhar_shafawi')).toHaveLength(3)
  })
})

describe('derived waqf signs', () => {
  it('marks the letters that carry a stop sign, and nothing where there is none', () => {
    expect(places('2:2', 'waqf_sign')).toHaveLength(2)
    expect(places('101:1', 'waqf_sign')).toBeUndefined()
  })
})

describe('lesson marks against the derived rules', () => {
  // Every letter a lesson marks by hand with a derived rule is among those derived for the verse;
  // the izhar examples also color the throat letter after the noon.
  it('never contradicts a verse the rule can be derived for', () => {
    for (const lesson of LESSONS) {
      for (const example of allExamples(lesson)) {
        for (const mark of example.marks ?? []) {
          if (!isDerivedRule(mark.rule) || mark.letter === undefined || mark.rule === 'waqf_sign') continue
          const derived = places(example.verseKey, mark.rule)
          const throat = mark.rule === 'izhar' && !isNoon(letterAt(example.verseKey, mark.word, mark.letter))
          if (derived && !throat) expect(derived, `${lesson.id} ${example.verseKey}`).toContain(`${mark.word}.${mark.letter}`)
        }
      }
    }
  })

  it('applies over the API tags, so a sakin qaf is still asked for as heavy', () => {
    const markup = getVerseMarkup('112:1')!
    const marks = derivedMarks(markup, 'tarqeeq')!
    const ruled = segmentsToLetters(applyMarks(parseTajweed(markup).segments, marks))
    expect(ruled.filter((l) => l.rule === 'tarqeeq')).toHaveLength(marks.length)
  })
})

describe('maddKind', () => {
  const kinds = (markup: string) => ruleRunLetters(markup, 'madda_obligatory').runs.map((run) => maddKind(verseLetters(markup), run))
  const lesson = (key: `${number}:${number}`) => kinds(getVerseMarkup(key)!)
  const fromPool = (key: string) => kinds((committedPool as QuizPool).verses[key])

  it('reads muttasil from a hamza in the same word', () => {
    expect(lesson('110:1')).toEqual(['madd_muttasil'])
    expect(lesson('85:1')).toEqual(['madd_muttasil'])
  })

  it('reads munfasil from a hamza starting the next word, also past the silent alif of a plural', () => {
    expect(lesson('97:1')).toEqual(['madd_munfasil'])
    expect(fromPool('2:76')).toContain('madd_munfasil')
  })

  it('reads the joined vocative and attention particles as munfasil, and the rest of that word as it is', () => {
    expect(lesson('74:1')).toEqual(['madd_munfasil'])
    // The attention ha (munfasil), then the hamza of the same word (muttasil).
    expect(fromPool('3:66').join(' ')).toContain('madd_munfasil madd_muttasil')
  })

  it('reads silah kubra from the small waw or ya of the pronoun ha', () => {
    expect(lesson('104:3')).toEqual(['silah_kubra'])
    expect(fromPool('2:93')).toContain('silah_kubra')
  })

  it('decides every span of the lessons and the quiz pool', () => {
    const lessonKeys = LESSONS.flatMap((l) => allExamples(l).map((e) => e.verseKey))
    const markups = [...lessonKeys.map((key) => getVerseMarkup(key)!), ...Object.values((committedPool as QuizPool).verses)]
    expect(markups.flatMap(kinds).filter((kind) => kind === undefined)).toEqual([])
  })

  it('decides nothing where no hamza follows', () => {
    const markup = getVerseMarkup('112:1')!.replace('\u064F', '\u064F\u0653')
    expect(maddKind(verseLetters(markup), verseLetters(markup).flatMap((l) => l.tapIndex ?? []))).toBeUndefined()
  })
})
