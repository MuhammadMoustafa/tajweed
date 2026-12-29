import { describe, expect, it } from 'vitest'
import { getVerseMarkup } from '../data/quran'
import committedPool from '../data/quiz-pool.json'
import { makharij } from '../lessons/makharij'
import { naturalMadd } from '../lessons/natural-madd'
import { qalqalah } from '../lessons/qalqalah'
import { hasQuiz, ruleRunLetters, tapCorrectIndices } from '../lessons/quiz'
import type { Lesson } from '../lessons/types'
import { answerRule, MADD_KIND_IDS, type AnswerId, type RuleId } from '../tajweed/rules'
import {
  drawQuiz,
  askedKey,
  drawReview,
  REVIEW_LENGTH,
  REVIEW_MAX_AUTHORED,
  questionFor,
  QUIZ_LENGTH,
  ruleOptions,
  taughtRules,
  type DrawnQuestion,
  usesPool,
} from './draw'
import type { QuizPool } from './pool'
import { createRng, type Rng } from './random'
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
  q.kind === 'choice' ? undefined : q.rule

const draw = (lesson: Lesson, seed: number) => drawQuiz({ lesson, pool, rng: createRng(seed), lessons: LESSONS_HERE })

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
      expect(options.every((o) => taught.includes(answerRule(o)))).toBe(true)
      expect(options).not.toContain('madda_obligatory')
      expect(options.length).toBeGreaterThanOrEqual(2)
      expect(options.length).toBeLessThanOrEqual(4)
    }
  })

  it('prefers look-alike rules as distractors', () => {
    const options = ruleOptions('madda_normal', taught, createRng(1))
    expect(options).toContain('madda_permissible')
    expect(options.filter((o: AnswerId) => answerRule(o) === 'madda_obligatory')).toHaveLength(1)
  })

  it('offers muttasil, munfasil and silah kubra apart', () => {
    for (const seed of SEEDS) {
      const options = ruleOptions('madd_munfasil', taught, createRng(seed))
      expect(options).toEqual(expect.arrayContaining([...MADD_KIND_IDS]))
      expect(options).toHaveLength(4)
      expect(options).not.toContain('madda_obligatory')
    }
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

  it.each([
    ['110:1', 'madd_muttasil'],
    ['97:1', 'madd_munfasil'],
    ['104:3', 'silah_kubra'],
  ] as const)('answers "which rule?" on the madd of %s with its kind, stored as the same rule', (verseKey, kind) => {
    const q = questionFor({ verseKey, markup: getVerseMarkup(verseKey)! }, 'madda_obligatory', ['madda_obligatory'], 'rule', createRng(1))
    if (q?.kind !== 'rule') throw new Error('not a "which rule?" question')
    expect(q.options[q.correctIndex]).toBe(kind)
    expect(askedKey(q)).toBe(`${verseKey}|madda_obligatory`)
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

describe('questions that are not clear are not drawn', () => {
  const api: RuleId[] = ['madda_normal', 'ghunnah', 'ham_wasl', 'idgham_ghunnah', 'laam_shamsiyah', 'slnt', 'hafs_special']

  it('no tap question where the markup leaves a letter of the rule untagged', () => {
    const tagged = (markup: string, rule: RuleId) =>
      questionFor({ verseKey: '1:1', markup }, rule, api, 'tap', createRng(1))?.kind
    // Natural madd written with a full alif is never tagged.
    expect(tagged(getVerseMarkup('1:2')!, 'madda_normal')).toBe('rule')
    // A doubled meem that idgham merged into is tagged idgham, not ghunnah.
    expect(tagged(getVerseMarkup('2:60')!, 'ghunnah')).not.toBe('tap')
    // The hamzat al-wasl that starts a verse is not tagged.
    expect(tagged(getVerseMarkup('1:2')!, 'ham_wasl')).not.toBe('tap')
    expect(tagged(getVerseMarkup('108:1')!, 'ghunnah')).toBe('tap')
  })

  it('offers no rule the letter could have as well', () => {
    for (const seed of SEEDS) {
      expect(ruleOptions('laam_shamsiyah', api, createRng(seed))).not.toContain('slnt')
      expect(ruleOptions('idgham_ghunnah', api, createRng(seed))).not.toContain('ghunnah')
      expect(ruleOptions('madda_normal', api, createRng(seed))).not.toContain('hafs_special')
    }
  })

  it('never asks one verse and rule twice, authored questions included', () => {
    for (const id of ['imalah-tashil-ishmam', 'hafs-two-ways', 'sad-seen', 'saktat']) {
      for (const seed of SEEDS) {
        const taps = drawQuiz({ lesson: findLesson(id)!, pool, rng: createRng(seed) }).flatMap((q) =>
          q.kind === 'tap' ? [`${q.verseKey}|${q.rule}`] : [],
        )
        expect(new Set(taps).size).toBe(taps.length)
      }
    }
  })
})

describe('drawQuiz', () => {
  it('is reproducible from a seed', () => {
    expect(draw(naturalMadd, 7)).toEqual(draw(naturalMadd, 7))
    expect(draw(naturalMadd, 7)).not.toEqual(draw(naturalMadd, 8))
  })

  it('gives a lesson without focus rules exactly its authored questions', () => {
    expect(draw(makharij, 1)).toEqual(makharij.quiz)
  })

  it('draws a full attempt about its own rules only', () => {
    // Natural madd has no tap question, so it needs the earlier rules as wrong options.
    for (const [lesson, lessons] of [[qalqalah, LESSONS_HERE], [naturalMadd, LESSONS]] as const) {
      for (const seed of SEEDS) {
        const questions = drawQuiz({ lesson, pool, rng: createRng(seed), lessons })
        expect(questions).toHaveLength(QUIZ_LENGTH)
        const asked = new Set<string>()
        for (const q of questions) {
          if (q.kind === 'choice') {
            expect(lesson.quiz).toContain(q)
            continue
          }
          const rule = ruleOf(q)!
          expect(lesson.focusRules).toContain(rule)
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

  it('takes its verses from the pool and the lesson’s examples', () => {
    for (const seed of SEEDS) {
      for (const q of draw(naturalMadd, seed)) {
        if (q.kind === 'choice') continue
        const fromExample = allExamples(naturalMadd).some((e) => e.verseKey === q.verseKey)
        const inPool = pool.rules[ruleOf(q) as 'qalaqah']?.includes(q.verseKey)
        expect(fromExample || inPool, q.verseKey).toBe(true)
      }
    }
  })

  it('offers an earlier lesson’s rule only as a wrong option', () => {
    const questions = SEEDS.flatMap((seed) => draw(qalqalah, seed))
    expect(questions.map(ruleOf).filter(Boolean)).not.toContain('madda_normal')
    expect(questions.flatMap((q) => (q.kind === 'rule' ? q.options : []))).toContain('madda_normal')
  })

  it('mixes tap and "which rule?" questions once two rules are taught', () => {
    const kinds = new Set(SEEDS.flatMap((seed) => draw(qalqalah, seed).map((q) => q.kind)))
    expect(kinds).toEqual(new Set(['tap', 'rule', 'choice']))
  })

  it('still draws from the examples when the pool is unavailable', () => {
    const questions = drawQuiz({ lesson: qalqalah, rng: createRng(1), lessons: LESSONS_HERE })
    expect(questions.length).toBeGreaterThan(0)
    for (const q of questions) {
      if (q.kind !== 'choice') expect(allExamples(qalqalah).map((e) => e.verseKey)).toContain(q.verseKey)
    }
  })
})

describe('drawQuiz over every lesson', () => {
  // What is asked: an authored question itself, else the verse and the rule or letters asked about.
  const askedSpan = (q: DrawnQuestion) =>
    q.kind === 'choice' ? q.prompt.en : `${q.verseKey}|${q.kind === 'tap' ? q.rule : q.letters.join(',')}`

  it.each(LESSONS.filter((l) => l.focusRules.length > 0).map((l) => [l.id, l] as const))(
    '%s: only its own rules, and no question twice',
    (_, lesson) => {
      for (const seed of SEEDS) {
        const questions = drawQuiz({ lesson, pool, rng: createRng(seed) })
        expect(questions.length).toBeGreaterThan(0)
        expect(questions.length).toBeLessThanOrEqual(QUIZ_LENGTH)
        const spans = questions.map(askedSpan)
        expect(spans, `${seed}`).toEqual([...new Set(spans)])
        const rules = questions.flatMap((q) => (q.kind === 'choice' ? [] : [`${q.verseKey}|${ruleOf(q)}`]))
        expect(rules, `${seed}`).toEqual([...new Set(rules)])

        for (const q of questions) {
          if (q.kind === 'choice') continue
          const rule = ruleOf(q)!
          expect(lesson.focusRules, `${seed}`).toContain(rule)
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
    },
  )

  it.each(['heavy-light', 'izhar', 'tafkhim-levels'])('%s asks about its own rules from the pool', (id) => {
    const lesson = findLesson(id)!
    const examples = new Set<string>(allExamples(lesson).map((e) => e.verseKey))
    const fromPool = drawQuiz({ lesson, pool, rng: createRng(1) }).filter(
      (q) => q.kind !== 'choice' && !examples.has(q.verseKey) && lesson.focusRules.includes(ruleOf(q)!),
    )
    expect(fromPool.length).toBeGreaterThanOrEqual(2)
  })

  it('asks about every letter of 112:1 when it is a heavy or light tap question', () => {
    const lesson = findLesson('heavy-light')!
    const taps = Array.from({ length: 100 }, (_, seed) => drawQuiz({ lesson, pool, rng: createRng(seed) }))
      .flat()
      .flatMap((q) => (q.kind === 'tap' && q.verseKey === '112:1' ? [q] : []))
    expect(taps.length).toBeGreaterThan(0)
    for (const q of taps) expect(tapCorrectIndices(q.markup, q.rule, q.marks)).toHaveLength(q.rule === 'tafkheem' ? 2 : 7)
  })

  it('asks the ra lesson about ra only, every ra of the rule, and says so', () => {
    const lesson = findLesson('ra')!
    const taps = Array.from({ length: 200 }, (_, seed) => drawQuiz({ lesson, pool, rng: createRng(seed) }))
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
    for (const key of ['67:14', '97:1', '103:1']) expect(taps.map((q) => q.verseKey)).not.toContain(key)
  })

  it('says a heavy or light tap question elsewhere is about every letter', () => {
    const lesson = findLesson('heavy-light')!
    const taps = Array.from({ length: 100 }, (_, seed) => drawQuiz({ lesson, pool, rng: createRng(seed) }))
      .flat()
      .flatMap((q) => (q.kind === 'tap' && (q.rule === 'tafkheem' || q.rule === 'tarqeeq') ? [q] : []))
    expect(taps.length).toBeGreaterThan(0)
    for (const q of taps) expect(q.prompt).toBe(q.rule === 'tafkheem' ? ui.quizHeavyPrompt : ui.quizLightPrompt)
  })

  it.each(['lam-rules', 'other-madd'].map((id) => [id]))('%s does not ask about an ayah twice', (id) => {
    const lesson = LESSONS.find((l) => l.id === id)!
    expect(lesson).toBeDefined()
    for (let seed = 1; seed <= 200; seed++) {
      const keys = drawQuiz({ lesson, pool, rng: createRng(seed) }).flatMap((q) =>
        q.kind === 'choice' ? [] : [q.verseKey],
      )
      expect(keys, `${seed}`).toEqual([...new Set(keys)])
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
    const keys = drawQuiz({ lesson, rng: createRng(1), lessons: [lesson] }).map((q) =>
      q.kind === 'choice' ? '' : q.verseKey,
    )
    expect(keys).toEqual(['97:1', '97:1'])
  })

  it('keeps every authored tap question', () => {
    for (const lesson of LESSONS) {
      const taps = (lesson.quiz ?? []).filter((q) => q.kind === 'tap')
      const drawn = Array.from({ length: 100 }, (_, seed) => drawQuiz({ lesson, pool, rng: createRng(seed) })).flat()
      for (const tap of taps) {
        expect(drawn.some((q) => q.kind === 'tap' && q.prompt === tap.prompt && q.verseKey === tap.verseKey), `${lesson.id} ${tap.verseKey}`).toBe(true)
      }
    }
    // A safety limit only: 100 attempts of every lesson take close to the default 5 s.
  }, 60_000)
})

describe('drawReview', () => {
  const seeds = Array.from({ length: 100 }, (_, i) => i + 1)
  const review = (seed: number, learned?: string[]) =>
    drawReview({ learned: learned && new Set(learned), pool, rng: createRng(seed) })
  const verseKeys = (questions: DrawnQuestion[]) => questions.flatMap((q) => (q.kind === 'choice' ? [] : [q.verseKey]))
  const isAuthored = (q: DrawnQuestion) => LESSONS.some((l) => (l.quiz ?? []).some((a) => a.prompt === q.prompt))

  it('spreads a review over the rules, with no ayah twice', () => {
    const askable = new Set(LESSONS.flatMap((l) => l.focusRules).filter((r) => r in pool.rules))
    const seen = new Set<RuleId>()
    for (const seed of seeds) {
      const questions = review(seed)
      expect(questions).toHaveLength(REVIEW_LENGTH)
      const keys = verseKeys(questions)
      expect(new Set(keys).size, `${seed}`).toBe(keys.length)
      const counts = new Map<RuleId, number>()
      for (const q of questions) {
        const rule = ruleOf(q)
        if (!rule) continue
        counts.set(rule, (counts.get(rule) ?? 0) + 1)
        seen.add(rule)
      }
      // Only authored questions can put a second one on a rule while others have none.
      expect(Math.max(...counts.values()), `${seed}`).toBeLessThanOrEqual(2)
      expect(counts.size, `${seed}`).toBeGreaterThanOrEqual(REVIEW_LENGTH - REVIEW_MAX_AUTHORED - 1)
      expect(questions.filter(isAuthored).length).toBeLessThanOrEqual(REVIEW_MAX_AUTHORED)
    }
    for (const rule of askable) expect(seen, rule).toContain(rule)
  })

  it('asks only about the learned lessons, and names one of them for each question', () => {
    const learned = ['qalqalah', 'natural-madd', 'makharij']
    for (const seed of seeds) {
      const questions = review(seed, learned)
      expect(questions).toHaveLength(REVIEW_LENGTH)
      expect(new Set(verseKeys(questions)).size).toBe(verseKeys(questions).length)
      for (const q of questions) {
        expect(learned).toContain(q.lessonId)
        const rule = ruleOf(q)
        if (rule) expect(['qalaqah', 'madda_normal']).toContain(rule)
        if (q.kind === 'rule') expect([...q.options].sort()).toEqual(['madda_normal', 'qalaqah'])
      }
      const count = (r: RuleId) => questions.filter((q) => ruleOf(q) === r).length
      expect(Math.abs(count('qalaqah') - count('madda_normal'))).toBeLessThanOrEqual(1)
    }
  })

  it('fills a review from one rule’s verses', () => {
    for (const seed of seeds) expect(review(seed, ['qalqalah'])).toHaveLength(REVIEW_LENGTH)
  })

  it('asks about heavy and light only once a lesson on every heavy and light letter is in scope', () => {
    const isWeight = (q: DrawnQuestion) => ruleOf(q) === 'tafkheem' || ruleOf(q) === 'tarqeeq'
    // Ra and the lam of Allah teach a case: only their authored questions may ask it.
    for (const seed of seeds) {
      for (const q of review(seed, ['lam-rules']).filter(isWeight)) expect(isAuthored(q)).toBe(true)
    }
    expect(seeds.flatMap((seed) => review(seed, ['heavy-light'])).filter(isWeight).length).toBeGreaterThan(0)
    const drawn = seeds.flatMap((seed) => review(seed)).filter((q) => !isAuthored(q) && isWeight(q))
    expect(drawn.length).toBeGreaterThan(0)
    for (const q of drawn) {
      expect(q.lessonId).toBe('heavy-light')
      if (q.kind === 'tap') expect(q.marks).toEqual(derivedMarks(q.markup, q.rule as 'tafkheem'))
    }
  })

  it('has only authored questions for lessons without rules, or without the pool', () => {
    const only = review(1, ['makharij'])
    expect(only).toHaveLength(makharij.quiz!.length)
    expect(only.every((q) => q.lessonId === 'makharij')).toBe(true)
    const offline = drawReview({ rng: createRng(1) })
    expect(offline.length).toBeGreaterThan(0)
    expect(offline.every(isAuthored)).toBe(true)
  })

  it('is empty when nothing in scope has a question, and reproducible from a seed', () => {
    expect(review(1, [])).toEqual([])
    expect(review(7)).toEqual(review(7))
    expect(review(7)).not.toEqual(review(8))
  })
})

describe('attempts that follow each other', () => {
  const generated = (questions: DrawnQuestion[]) => questions.filter((q) => q.kind !== 'choice').map(askedKey)
  const pooled = LESSONS.filter(usesPool)

  /** `count` attempts of one visit: each given what the earlier ones asked, in the order asked. */
  const attempts = (count: number, next: (rng: Rng, history: string[]) => DrawnQuestion[]) => {
    let history: string[] = []
    return Array.from({ length: count }, (_, i) => {
      const questions = next(createRng(i + 1), history)
      const keys = questions.map(askedKey)
      history = [...history.filter((k) => !keys.includes(k)), ...keys]
      return questions
    })
  }

  it.each(pooled.map((l) => [l.id, l] as const))('%s: shares no generated question with the one before', (_, lesson) => {
    const drawn = attempts(6, (rng, history) => drawQuiz({ lesson, pool, rng, history }))
    drawn.slice(1).forEach((questions, i) => {
      expect(questions.length).toBe(drawn[0].length)
      const before = new Set(generated(drawn[i]))
      expect(generated(questions).filter((k) => before.has(k))).toEqual([])
    })
  })

  it('shares none between full reviews', () => {
    const drawn = attempts(10, (rng, history) => drawReview({ pool, rng, history }))
    drawn.slice(1).forEach((questions, i) => {
      const before = new Set(generated(drawn[i]))
      expect(generated(questions).filter((k) => before.has(k)), `${i}`).toEqual([])
    })
  })

  it('starts over from the least recently asked once nothing is new', () => {
    // Two verses of one rule, asked one at a time.
    const lesson: Lesson = {
      ...qalqalah,
      sections: [],
      examples: ['112:1', '112:3'].map((verseKey) => ({
        ...allExamples(qalqalah)[0],
        verseKey: verseKey as '112:1',
        marks: undefined,
      })),
      quiz: [],
      focusRules: ['qalaqah'],
    }
    const lessons = [naturalMadd, lesson]
    const whole = drawQuiz({ lesson, rng: createRng(1), lessons }).map(askedKey)
    expect(whole).toHaveLength(2)
    for (const seed of SEEDS) {
      // Both asked before: both come again. An authored or generated key alike is just a key.
      expect(drawQuiz({ lesson, rng: createRng(seed), history: whole, lessons }).map(askedKey).sort()).toEqual(
        [...whole].sort(),
      )
    }
  })

  it('takes the least recently asked first when there are more than it needs', () => {
    const lesson: Lesson = { ...qalqalah, sections: [], examples: [], quiz: [] }
    const all = pool.rules.qalaqah!.map((key) => `${key}|qalaqah`)
    expect(all.length).toBeGreaterThan(QUIZ_LENGTH)
    for (const seed of SEEDS) {
      const asked = drawQuiz({ lesson, pool, rng: createRng(seed), history: all, lessons: LESSONS_HERE }).map(askedKey)
      expect(asked.sort()).toEqual(all.slice(0, QUIZ_LENGTH).sort())
    }
  })
})
