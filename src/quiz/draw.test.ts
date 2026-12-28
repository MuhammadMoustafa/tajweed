import { describe, expect, it } from 'vitest'
import { getVerseMarkup } from '../data/quran'
import committedPool from '../data/quiz-pool.json'
import { makharij } from '../lessons/makharij'
import { naturalMadd } from '../lessons/natural-madd'
import { qalqalah } from '../lessons/qalqalah'
import { hasQuiz, ruleRunLetters, tapCorrectIndices } from '../lessons/quiz'
import type { Lesson } from '../lessons/types'
import type { RuleId } from '../tajweed/rules'
import {
  drawQuiz,
  MAX_EARLIER,
  MIN_OWN_FOR_EARLIER,
  questionFor,
  QUIZ_LENGTH,
  ruleOptions,
  taughtRules,
  WEIGHT_LESSONS,
  type DrawnQuestion,
} from './draw'
import { DIFFICULTIES, type Difficulty, type QuizPool } from './pool'
import { createRng } from './random'
import { allExamples, findLesson, LESSONS } from '../lessons'
import { derivedMarks, isDerivedRule } from '../tajweed/derived'
import { segmentsToLetters } from '../tajweed/graphemes'
import { writesLetter } from '../tajweed/letters'
import { applyMarks } from '../tajweed/marks'
import { parseTajweed } from '../tajweed/parse'
import { ui } from '../i18n/ui'

const pool = committedPool as QuizPool
const SEEDS = Array.from({ length: 25 }, (_, i) => i + 1)
const LESSONS_HERE: Lesson[] = [makharij, qalqalah, naturalMadd]

/** The rule a generated question asks about. */
const ruleOf = (q: DrawnQuestion): RuleId | undefined =>
  q.kind === 'tap' ? q.rule : q.kind === 'rule' ? q.options[q.correctIndex] : undefined

const draw = (lesson: Lesson, difficulty: Difficulty, seed: number) =>
  drawQuiz({ lesson, difficulty, pool, rng: createRng(seed), lessons: LESSONS_HERE })

describe('taughtRules / hasQuiz', () => {
  it('collects the focus rules of every lesson up to this one, by order', () => {
    expect(taughtRules(naturalMadd, LESSONS_HERE)).toEqual(['madda_normal'])
    expect(new Set(taughtRules(qalqalah, LESSONS_HERE))).toEqual(new Set(['madda_normal', 'qalaqah']))
    // Reordered: qalqalah before natural madd asks only about itself.
    const earlier = { ...qalqalah, order: 0.5 }
    expect(taughtRules(earlier, [earlier, makharij, naturalMadd])).toEqual(['qalaqah'])
  })

  it('gives a lesson without focus rules none, even after other lessons', () => {
    expect(taughtRules({ ...makharij, order: 99 }, LESSONS_HERE)).toEqual([])
  })

  it('has a quiz for authored questions or focus rules', () => {
    expect(hasQuiz(makharij)).toBe(true)
    expect(hasQuiz({ ...makharij, quiz: undefined })).toBe(false)
    expect(hasQuiz({ ...qalqalah, quiz: undefined })).toBe(true)
  })
})

describe('ruleOptions', () => {
  const taught: RuleId[] = ['madda_normal', 'madda_obligatory', 'madda_permissible', 'qalaqah', 'ikhafa', 'ghunnah']

  it('always includes the right answer, once, among unique taught rules, at most four', () => {
    for (const seed of SEEDS) {
      const options = ruleOptions('madda_normal', taught, createRng(seed))
      expect(options).toContain('madda_normal')
      expect(new Set(options).size).toBe(options.length)
      expect(options.every((o) => taught.includes(o))).toBe(true)
      expect(options.length).toBeGreaterThanOrEqual(2)
      expect(options.length).toBeLessThanOrEqual(4)
    }
  })

  it('prefers look-alike rules as distractors', () => {
    const options = ruleOptions('madda_normal', taught, createRng(1))
    expect(options).toEqual(expect.arrayContaining(['madda_obligatory', 'madda_permissible']))
  })

  it('is empty when only one rule has been taught', () => {
    expect(ruleOptions('qalaqah', ['qalaqah'], createRng(1))).toEqual([])
  })
})

describe('questionFor', () => {
  const source = (key: '97:1' | '112:3') => ({ verseKey: key, markup: getVerseMarkup(key)! })

  it('makes a tap question when every span of the rule is one letter', () => {
    const q = questionFor(source('112:3'), 'qalaqah', ['qalaqah'], 'tap', createRng(1))
    expect(q).toMatchObject({ kind: 'tap', rule: 'qalaqah', verseKey: '112:3' })
    expect(q?.prompt.en).toContain('Qalqalah')
    expect(q?.prompt.ar.trim()).not.toBe('')
  })

  it('asks "which rule?" on the noon of an ikhfa span that also covers the next letter (97:1)', () => {
    const q = questionFor(source('97:1'), 'ikhafa', ['ikhafa', 'idgham_ghunnah', 'qalaqah'], 'tap', createRng(1))
    expect(q?.kind).toBe('rule')
    if (q?.kind !== 'rule') return
    expect(q.options[q.correctIndex]).toBe('ikhafa')
    // The whole span: the noon and the ta that causes the ikhfa.
    expect(q.letters).toEqual(ruleRunLetters(q.markup, 'ikhafa').runs[0])
    expect(q.letters).toHaveLength(2)
  })

  it('gives up when neither kind fits', () => {
    expect(questionFor(source('97:1'), 'ikhafa', ['ikhafa'], 'tap', createRng(1))).toBeUndefined()
    expect(questionFor(source('112:3'), 'iqlab', ['iqlab', 'ikhafa'], 'tap', createRng(1))).toBeUndefined()
  })
})

describe('drawQuiz', () => {
  it('is reproducible from a seed', () => {
    expect(draw(naturalMadd, 'medium', 7)).toEqual(draw(naturalMadd, 'medium', 7))
    expect(draw(naturalMadd, 'medium', 7)).not.toEqual(draw(naturalMadd, 'medium', 8))
  })

  it('gives a lesson without focus rules exactly its authored questions', () => {
    expect(draw(makharij, 'hard', 1)).toEqual(makharij.quiz)
  })

  it.each(['easy', 'medium', 'hard'] as const)('draws a full %s attempt about taught rules only', (difficulty) => {
    for (const lesson of [qalqalah, naturalMadd]) {
      const taught = taughtRules(lesson, LESSONS_HERE)
      for (const seed of SEEDS) {
        const questions = draw(lesson, difficulty, seed)
        expect(questions).toHaveLength(QUIZ_LENGTH)
        const asked = new Set<string>()
        for (const q of questions) {
          if (q.kind === 'choice') {
            expect(lesson.quiz).toContain(q)
            continue
          }
          const rule = ruleOf(q)!
          expect(taught).toContain(rule)
          expect(asked.has(`${q.verseKey}|${rule}`)).toBe(false)
          asked.add(`${q.verseKey}|${rule}`)
          if (q.kind === 'tap') expect(tapCorrectIndices(q.markup, q.rule, q.marks).length).toBeGreaterThan(0)
          if (q.kind === 'rule') {
            expect(new Set(q.options).size).toBe(q.options.length)
            expect(tapCorrectIndices(q.markup, rule, q.marks)).toEqual(expect.arrayContaining(q.letters))
          }
        }
      }
    }
  })

  it('takes pool verses from the chosen difficulty, and its examples from the lesson', () => {
    for (const seed of SEEDS) {
      for (const difficulty of ['easy', 'hard'] as const) {
        for (const q of draw(naturalMadd, difficulty, seed)) {
          if (q.kind === 'choice') continue
          const fromExample = allExamples(naturalMadd).some((e) => e.verseKey === q.verseKey)
          const inTier = pool.rules[ruleOf(q) as 'qalaqah']?.[difficulty].includes(q.verseKey)
          expect(fromExample || inTier, `${difficulty} ${q.verseKey}`).toBe(true)
        }
      }
    }
  })

  it('asks mostly about the lesson’s own rule, and reviews earlier ones', () => {
    const rules = SEEDS.flatMap((seed) => draw(qalqalah, 'medium', seed).map(ruleOf)).filter(Boolean)
    const own = rules.filter((r) => r === 'qalaqah').length
    expect(own).toBeGreaterThan(rules.length / 2)
    expect(rules).toContain('madda_normal')
  })

  it('mixes tap and "which rule?" questions once two rules are taught', () => {
    const kinds = new Set(SEEDS.flatMap((seed) => draw(qalqalah, 'medium', seed).map((q) => q.kind)))
    expect(kinds).toEqual(new Set(['tap', 'rule', 'choice']))
  })

  it('draws different pool verses at different difficulties', () => {
    const verses = (d: Difficulty) =>
      new Set(draw(qalqalah, d, 3).flatMap((q) => (q.kind === 'choice' ? [] : [q.verseKey])))
    expect(verses('easy')).not.toEqual(verses('hard'))
  })

  it('still draws from the examples when the pool is unavailable', () => {
    const questions = drawQuiz({ lesson: qalqalah, difficulty: 'easy', rng: createRng(1), lessons: LESSONS_HERE })
    expect(questions.length).toBeGreaterThan(0)
    for (const q of questions) {
      if (q.kind !== 'choice') expect(allExamples(qalqalah).map((e) => e.verseKey)).toContain(q.verseKey)
    }
  })
})

describe('drawQuiz over every lesson', () => {
  const taughtByPool = (lesson: Lesson, rule: RuleId) =>
    lesson.focusRules.includes(rule) && (!['tafkheem', 'tarqeeq'].includes(rule) || WEIGHT_LESSONS.includes(lesson.id))

  it.each(LESSONS.filter((l) => l.focusRules.length > 0).map((l) => [l.id, l] as const))(
    '%s: mostly its own questions, never more than two from earlier lessons',
    (_, lesson) => {
      const examples = new Set<string>(allExamples(lesson).map((e) => e.verseKey))
      for (const difficulty of DIFFICULTIES) {
        for (const seed of SEEDS) {
          const questions = drawQuiz({ lesson, difficulty, pool, rng: createRng(seed) })
          expect(questions.length).toBeGreaterThan(0)
          expect(questions.length).toBeLessThanOrEqual(QUIZ_LENGTH)
          // Own: authored, on the lesson's examples, or from the pool for a rule the lesson teaches.
          const earlier = questions.filter(
            (q) => q.kind !== 'choice' && !examples.has(q.verseKey) && !(lesson.quiz ?? []).some((a) => a.kind === 'tap' && a.verseKey === q.verseKey) && !taughtByPool(lesson, ruleOf(q)!),
          )
          const own = questions.length - earlier.length
          expect(earlier.length, `${difficulty} ${seed}`).toBeLessThanOrEqual(MAX_EARLIER)
          if (earlier.length > 0) expect(own).toBeGreaterThanOrEqual(MIN_OWN_FOR_EARLIER)

          for (const q of questions) {
            if (q.kind === 'choice') continue
            const rule = ruleOf(q)!
            // A tap answer is every letter of a derived rule in the verse.
            if (q.kind === 'tap' && isDerivedRule(rule) && lesson.id !== 'ra') expect(q.marks).toEqual(derivedMarks(q.markup, rule))
            if (q.kind === 'rule' && (rule === 'tafkheem' || rule === 'tarqeeq'))
              expect([...q.options].sort()).toEqual(['tafkheem', 'tarqeeq'])
            else if (q.kind === 'rule') {
              expect(q.options).not.toContain('tafkheem')
              expect(q.options).not.toContain('tarqeeq')
            }
          }
        }
      }
    },
  )

  it.each(['heavy-light', 'izhar', 'tafkhim-levels'])('%s asks about its own rules from the pool', (id) => {
    const lesson = findLesson(id)!
    const examples = new Set<string>(allExamples(lesson).map((e) => e.verseKey))
    for (const difficulty of DIFFICULTIES) {
      const fromPool = drawQuiz({ lesson, difficulty, pool, rng: createRng(1) }).filter(
        (q) => q.kind !== 'choice' && !examples.has(q.verseKey) && lesson.focusRules.includes(ruleOf(q)!),
      )
      expect(fromPool.length, difficulty).toBeGreaterThanOrEqual(2)
    }
  })

  it('asks about every letter of 112:1 when it is a heavy or light tap question', () => {
    const lesson = findLesson('heavy-light')!
    const taps = Array.from({ length: 100 }, (_, seed) => drawQuiz({ lesson, difficulty: 'easy', pool, rng: createRng(seed) }))
      .flat()
      .flatMap((q) => (q.kind === 'tap' && q.verseKey === '112:1' ? [q] : []))
    expect(taps.length).toBeGreaterThan(0)
    for (const q of taps) expect(tapCorrectIndices(q.markup, q.rule, q.marks)).toHaveLength(q.rule === 'tafkheem' ? 2 : 7)
  })

  it('asks the ra lesson about ra only, every ra of the rule, and says so', () => {
    const lesson = findLesson('ra')!
    const taps = Array.from({ length: 200 }, (_, seed) => drawQuiz({ lesson, difficulty: 'easy', pool, rng: createRng(seed) }))
      .flat()
      .flatMap((q) => (q.kind === 'tap' && (q.rule === 'tafkheem' || q.rule === 'tarqeeq') ? [q] : []))
    expect(taps.length).toBeGreaterThan(0)
    for (const q of taps) {
      const rule = q.rule as 'tafkheem' | 'tarqeeq'
      expect(q.prompt).toBe(rule === 'tafkheem' ? ui.quizHeavyRaPrompt : ui.quizLightRaPrompt)
      const letters = segmentsToLetters(applyMarks(parseTajweed(q.markup).segments, q.marks!))
      const ras = letters.filter((l) => writesLetter(l.text, 'ر'))
      expect(ras.every((l) => l.rule === 'tafkheem' || l.rule === 'tarqeeq'), q.verseKey).toBe(true)
      expect(tapCorrectIndices(q.markup, rule, q.marks)).toEqual(ras.filter((l) => l.rule === rule).map((l) => l.tapIndex))
    }
    // These end on a ra that sounds differently stopping and reading on: never tapped.
    for (const key of ['97:1', '100:11', '102:2', '103:1']) expect(taps.map((q) => q.verseKey)).not.toContain(key)
  })

  it('says a heavy or light tap question elsewhere is about every letter', () => {
    const lesson = findLesson('heavy-light')!
    const taps = Array.from({ length: 100 }, (_, seed) => drawQuiz({ lesson, difficulty: 'easy', pool, rng: createRng(seed) }))
      .flat()
      .flatMap((q) => (q.kind === 'tap' && (q.rule === 'tafkheem' || q.rule === 'tarqeeq') ? [q] : []))
    expect(taps.length).toBeGreaterThan(0)
    for (const q of taps) expect(q.prompt).toBe(q.rule === 'tafkheem' ? ui.quizHeavyPrompt : ui.quizLightPrompt)
  })

  it.each(['practice-fatiha', 'practice-nas', 'practice-ikhlas-falaq', 'practice-asr-kawthar', 'lam-rules', 'other-madd'].map((id) => [id]))('%s does not ask about an ayah twice', (id) => {
    const lesson = LESSONS.find((l) => l.id === id)!
    expect(lesson).toBeDefined()
    for (const difficulty of DIFFICULTIES) {
      for (let seed = 1; seed <= 200; seed++) {
        const keys = drawQuiz({ lesson, difficulty, pool, rng: createRng(seed) }).flatMap((q) =>
          q.kind === 'choice' ? [] : [q.verseKey],
        )
        expect(keys, `${difficulty} ${seed}`).toEqual([...new Set(keys)])
      }
    }
  })

  it('repeats an ayah when there is no other to ask about', () => {
    // 97:1 has both an ikhfa and a qalqalah, and without the pool it is the only verse.
    const lesson: Lesson = {
      ...qalqalah,
      sections: [],
      examples: [{ ...allExamples(qalqalah)[0], verseKey: '97:1', marks: undefined }],
      quiz: [],
      focusRules: ['qalaqah', 'ikhafa'],
    }
    const keys = drawQuiz({ lesson, difficulty: 'easy', rng: createRng(1), lessons: [lesson] }).map((q) =>
      q.kind === 'choice' ? '' : q.verseKey,
    )
    expect(keys).toEqual(['97:1', '97:1'])
  })

  it('keeps every authored tap question', () => {
    for (const lesson of LESSONS) {
      const taps = (lesson.quiz ?? []).filter((q) => q.kind === 'tap')
      const drawn = Array.from({ length: 100 }, (_, seed) => drawQuiz({ lesson, difficulty: 'easy', pool, rng: createRng(seed) })).flat()
      for (const tap of taps) {
        expect(drawn.some((q) => q.kind === 'tap' && q.prompt === tap.prompt && q.verseKey === tap.verseKey), `${lesson.id} ${tap.verseKey}`).toBe(true)
      }
    }
  })
})
