import { getVerseMarkup } from '../data/quran'
import type { Bilingual } from '../i18n/bilingual'
import { ui, withRuleName } from '../i18n/ui'
import { allExamples, LESSONS, lessonTeaching, WEIGHT_LESSONS } from '../lessons'
import { ruleRunLetters, verseLetters } from '../lessons/quiz'
import type { Lesson, QuizChoiceQuestion, QuizQuestion, VerseKey } from '../lessons/types'
import { derivedMarks, isDerivedRule, maddKind, taggedEvery } from '../tajweed/derived'
import { writesLetter, type ArabicLetter } from '../tajweed/letters'
import type { Mark } from '../tajweed/marks'
import { ALL_RULES, answerRule, confusableRules, MADD_KIND_IDS, type AnswerId, type RuleId } from '../tajweed/rules'
import { isPoolRule, type QuizPool } from './pool'
import { pick, shuffle, type Rng } from './random'

/** A verse a question is asked on, with its markup resolved (from quran.json or the pool). */
interface VerseSource {
  verseKey: VerseKey
  markup: string
  marks?: readonly Mark[]
}

/** "Tap the letters that have `rule`": answers are derived from the markup (tapCorrectIndices). */
export interface DrawnTapQuestion extends VerseSource {
  kind: 'tap'
  prompt: Bilingual
  rule: RuleId
}

/** "Which rule is at the highlighted part?" — `letters` are the tapIndexes of one whole span of the
 *  `rule` (a single letter for heavy and light, which belong to each letter), `options` rules, with
 *  the kinds of madd named apart (AnswerId). */
export interface DrawnRuleQuestion extends VerseSource {
  kind: 'rule'
  prompt: Bilingual
  rule: RuleId
  letters: number[]
  options: AnswerId[]
  correctIndex: number
}

/** One question of an attempt, ready to render: generated, or one of the lesson's authored ones. */
export type DrawnQuestion = DrawnTapQuestion | DrawnRuleQuestion | QuizChoiceQuestion

/** Most questions per attempt: a lesson with less material of its own asks fewer. */
export const QUIZ_LENGTH = 8
const MAX_AUTHORED = 2
const MAX_FROM_EXAMPLES = 2
const MAX_OPTIONS = 4

type WeightRule = 'tafkheem' | 'tarqeeq'
const WEIGHT_RULES: readonly RuleId[] = ['tafkheem', 'tarqeeq'] satisfies WeightRule[]
const isWeightRule = (rule: RuleId): rule is WeightRule => WEIGHT_RULES.includes(rule)

/** Never a wrong "which rule?" option: a letter can have one of these besides the rule asked about
 *  (a sun lam is silent too), or it is not a rule to name at all (a Hafs special word). */
const NEVER_DISTRACTORS: readonly RuleId[] = ['waqf_sign', 'slnt', 'hafs_special']
/** A merge into noon or meem also leaves a doubled letter with a ghunnah. */
const DOUBLED_BY_MERGE: readonly RuleId[] = ['idgham_ghunnah', 'idgham_shafawi']
/** Rules never asked as "which rule?": a letter with a stop sign can have any rule besides, and a
 *  Hafs special word is not a rule to pick from a list. */
const TAP_ONLY: readonly RuleId[] = ['waqf_sign', 'hafs_special']

/** Lessons whose heavy/light questions are about one letter only: their marks are hand-placed on it. */
const ONE_LETTER_LESSONS: Readonly<Record<string, ArabicLetter>> = { ra: 'ر' }

/** What a lesson's learner can be asked about heavy and light letters. */
export interface WeightScope {
  /** False before the heavy and light letters are taught: no verse can be asked for all of them. */
  taught: boolean
  /** Ask about this letter only. */
  letter?: ArabicLetter
}
const ALL_LETTERS: WeightScope = { taught: true }

/** Whether `marks` say heavy or light for every `letter` in the verse, none of them depending on
 *  whether the reader stops: a verse ending on the letter sounds it one way stopping, another not. */
function marksEvery(source: VerseSource, letter: ArabicLetter): boolean {
  const letters = verseLetters(source.markup, source.marks)
  const last = letters.at(-1)
  if (last && writesLetter(last.text, letter)) return false
  return letters.filter((l) => writesLetter(l.text, letter)).every((l) => l.rule !== undefined && isWeightRule(l.rule))
}

/** Whether the learner of `lesson` has been taught the heavy and light letters. */
const weightTaught = (lesson: Lesson, lessons: readonly Lesson[]) =>
  WEIGHT_LESSONS.includes(lesson.id) || lessons.some((l) => WEIGHT_LESSONS.includes(l.id) && l.order < lesson.order)

/**
 * Rules a lesson's learner has met: the focus rules of every lesson up to it in `order`, which
 * "which rule?" may offer as options (a quiz asks only about the lesson's own focus rules). A
 * lesson without focus rules (e.g. makharij) gets none — only its authored questions.
 */
export function taughtRules(lesson: Lesson, lessons: readonly Lesson[] = LESSONS): RuleId[] {
  if (lesson.focusRules.length === 0) return []
  const rules = lessons.filter((l) => l.order <= lesson.order).flatMap((l) => l.focusRules)
  return [...new Set([...lesson.focusRules, ...rules])]
}

/** The lesson's own rules the pool can be asked about: heavy and light only in a WEIGHT_LESSONS one. */
const poolRules = (lesson: Lesson): RuleId[] =>
  lesson.focusRules.filter((rule) => isPoolRule(rule) && (!isWeightRule(rule) || WEIGHT_LESSONS.includes(lesson.id)))

/** Whether a lesson's quiz draws verses from the whole-Quran pool. */
export const usesPool = (lesson: Lesson): boolean => !lesson.quizOnItsSurahs && poolRules(lesson).length > 0

/**
 * Options for "which rule?" answered by `answer`: the answer, then its look-alikes (confusableRules)
 * and then other rules, all among `taught` — never a rule the learner hasn't met — up to
 * MAX_OPTIONS, shuffled. Heavy and light are only offered against each other. No rule the letter
 * could have as well is offered (heavy, light, NEVER_DISTRACTORS; ghunnah beside a merge that
 * doubles). `madda_obligatory` is never offered under its combined name: a kind of it is offered
 * beside the other kinds, and as a wrong answer to another rule it is one kind of the three.
 * Empty when there is nothing to choose between.
 */
export function ruleOptions(answer: AnswerId, taught: readonly RuleId[], rng: Rng): AnswerId[] {
  const rule = answerRule(answer)
  const fillers = WEIGHT_RULES.includes(rule)
    ? []
    : shuffle(taught, rng).filter((r) => !WEIGHT_RULES.includes(r))
  const excluded = [rule, ...NEVER_DISTRACTORS, ...(DOUBLED_BY_MERGE.includes(rule) ? (['ghunnah'] as const) : [])]
  const others = [...confusableRules(rule), ...fillers].filter((r) => !excluded.includes(r) && taught.includes(r))
  const otherKinds = answer === rule ? [] : MADD_KIND_IDS.filter((kind) => kind !== answer)
  const named = [...new Set(others)].map((r): AnswerId => (r === 'madda_obligatory' ? pick(MADD_KIND_IDS, rng) : r))
  const options = [answer, ...otherKinds, ...named].slice(0, MAX_OPTIONS)
  return options.length < 2 ? [] : shuffle(options, rng)
}

/**
 * The marks a question about `rule` on `source` uses, and whether they name every letter that has
 * it (what a tap question needs). A derived rule (derived.ts) is read from the verse; where that
 * refuses the verse, a lesson's hand-placed marks may still point at one letter, except for a stop
 * sign, which is only where the text prints one. A one-letter lesson's heavy and light are never
 * derived: its marks are complete when they cover every such letter of the verse.
 */
function marksFor(source: VerseSource, rule: RuleId, weight: WeightScope): { marks?: readonly Mark[]; complete: boolean } | undefined {
  if (!isDerivedRule(rule)) return { marks: source.marks, complete: true }
  if (isWeightRule(rule) && weight.letter) {
    return source.marks && { marks: source.marks, complete: marksEvery(source, weight.letter) }
  }
  const marks = weight.taught || !isWeightRule(rule) ? derivedMarks(source.markup, rule) : undefined
  if (marks) return { marks, complete: true }
  return source.marks && rule !== 'waqf_sign' ? { marks: source.marks, complete: false } : undefined
}

const WEIGHT_PROMPTS = {
  all: { tafkheem: ui.quizHeavyPrompt, tarqeeq: ui.quizLightPrompt },
  ra: { tafkheem: ui.quizHeavyRaPrompt, tarqeeq: ui.quizLightRaPrompt },
} satisfies Record<string, Record<WeightRule, Bilingual>>

/** Tap prompts that must say more than the rule's name: which of the letters involved to tap. */
const TAP_PROMPTS: Partial<Record<RuleId, Bilingual>> = {
  idgham_mithlayn: ui.quizMergedPrompt,
  idgham_mutajanisayn: ui.quizMergedPrompt,
  idgham_mutaqaribayn: ui.quizMergedPrompt,
  slnt: ui.quizSilentPrompt,
  waqf_sign: ui.quizStopSignPrompt,
  hafs_special: ui.quizSpecialPrompt,
}

const tapPrompt = (rule: RuleId, weight: WeightScope): Bilingual =>
  isWeightRule(rule)
    ? WEIGHT_PROMPTS[weight.letter ? 'ra' : 'all'][rule]
    : withRuleName(TAP_PROMPTS[rule] ?? ui.quizTapPrompt, ALL_RULES[rule].name)

/**
 * A question about `rule` on `source`, of the `prefer`red kind when the verse allows it: a tap
 * question needs every letter of the rule (taggedEvery), and for an API rule each of its spans to be one letter
 * (the API tags some noon rules on the noon and the next letter, which a "tap the letters" answer
 * can't fairly include); a "which rule?" question needs options. `weight` is what may be asked
 * about heavy and light letters. Undefined when the verse can't carry either.
 */
export function questionFor(
  source: VerseSource,
  rule: RuleId,
  taught: readonly RuleId[],
  prefer: 'tap' | 'rule',
  rng: Rng,
  weight: WeightScope = ALL_LETTERS,
): DrawnTapQuestion | DrawnRuleQuestion | undefined {
  const found = marksFor(source, rule, weight)
  if (!found) return undefined
  const asked: VerseSource = { ...source, marks: found.marks }
  const { runs, unplaced } = ruleRunLetters(asked.markup, rule, asked.marks)
  if (runs.length === 0 || unplaced > 0) return undefined
  const tap = (): DrawnTapQuestion | undefined =>
    found.complete && (isDerivedRule(rule) || (runs.every((run) => run.length === 1) && taggedEvery(source.markup, rule)))
      ? { kind: 'tap', prompt: tapPrompt(rule, weight), ...asked, rule }
      : undefined
  const which = (): DrawnRuleQuestion | undefined => {
    if (TAP_ONLY.includes(rule)) return undefined
    // The whole span, so the letter that causes the rule shows too. Heavy and light are each
    // letter's own, and their runs are only neighbours that share it: ask about the first.
    // A madd whose kind the text does not decide is not asked.
    const read = rule === 'madda_obligatory' ? verseLetters(asked.markup) : []
    const spans = (rule === 'izhar' ? joinTouching(runs) : runs).flatMap((run) => {
      const answer = rule === 'madda_obligatory' ? maddKind(read, run) : rule
      return answer ? [{ run, answer }] : []
    })
    if (spans.length === 0) return undefined
    const { run, answer } = pick(spans, rng)
    const options = ruleOptions(answer, taught, rng)
    if (options.length === 0) return undefined
    const letters = isWeightRule(rule) ? run.slice(0, 1) : run
    return { kind: 'rule', prompt: ui.quizRulePrompt, ...asked, rule, letters, options, correctIndex: options.indexOf(answer) }
  }
  return prefer === 'tap' ? (tap() ?? which()) : (which() ?? tap())
}

/** Joins runs that touch but for a space: the derived izhar marks its noon and the throat letter
 *  that causes it, which are two runs when they are in two words. */
function joinTouching(runs: readonly number[][]): number[][] {
  const joined: number[][] = []
  for (const run of runs) {
    const prev = joined.at(-1)
    if (prev && prev.at(-1)! + 1 === run[0]) prev.push(...run)
    else joined.push([...run])
  }
  return joined
}

/** An authored question, with a tap question's markup looked up; undefined if it's missing. */
function resolveAuthored(question: QuizQuestion, weight: WeightScope): DrawnQuestion | undefined {
  if (question.kind === 'choice') return question
  const markup = getVerseMarkup(question.verseKey)
  if (!markup) return undefined
  const { kind, prompt, verseKey, rule } = question
  // A tap answer must be every letter of the rule.
  const found = marksFor({ verseKey, markup, marks: question.marks }, rule, weight)
  if (!found?.complete) return undefined
  const { marks } = found
  return { kind, prompt, verseKey, rule, markup, ...(marks ? { marks } : {}) }
}

/** The pool's verses for `rule`. */
const poolKeys = (pool: QuizPool, rule: RuleId): VerseKey[] => (isPoolRule(rule) ? (pool.rules[rule] ?? []) : [])

const spanKey = (verseKey: VerseKey, rule: RuleId) => `${verseKey}|${rule}`

/** What makes two questions the same one: the verse and rule asked, or an authored choice's prompt.
 *  The history of asked questions (src/progress.ts) holds these. */
export const askedKey = (q: DrawnQuestion | QuizQuestion): string =>
  q.kind === 'choice' ? `choice|${q.prompt.en}` : spanKey(q.verseKey, q.rule)

/** How recently each key was asked (higher is later), from a history listed oldest first. */
const recency = (history: readonly string[]): ReadonlyMap<string, number> => new Map(history.map((key, i) => [key, i]))

/** Orders by last asked: the never asked first, then the least recently asked. */
const byRecency =
  <T>(ranks: ReadonlyMap<string, number>, keyOf: (item: T) => string) =>
  (a: T, b: T) =>
    (ranks.get(keyOf(a)) ?? -1) - (ranks.get(keyOf(b)) ?? -1)

/**
 * One quiz attempt for `lesson`: up to QUIZ_LENGTH questions, all its own and no two the same (a
 * verse and rule, or an authored one). Questions in `history` (askedKey, oldest first) are asked
 * again only when the lesson has not enough others, the least recently asked first. First up to MAX_AUTHORED authored ones, up to
 * MAX_FROM_EXAMPLES from its examples, then verses from `pool` (hard first) for its own rules,
 * and more examples and authored ones if the pool has too few. It comes up short rather than ask
 * about an earlier lesson's rule. A lesson without focus rules gets all its authored questions and
 * nothing else; one with `quizOnItsSurahs` gets nothing from the pool. An ayah is asked about twice
 * (for another rule) only when the lesson has no other left. All randomness comes from `rng`, so a
 * seed and history reproduce the attempt.
 */
export function drawQuiz({
  lesson,
  pool,
  rng,
  history = [],
  lessons = LESSONS,
}: {
  history?: readonly string[]
  lesson: Lesson
  /** Not needed (and may still be loading) for a lesson that does not use it (usesPool). */
  pool?: QuizPool
  rng: Rng
  lessons?: readonly Lesson[]
}): DrawnQuestion[] {
  const weight: WeightScope = { taught: weightTaught(lesson, lessons), letter: ONE_LETTER_LESSONS[lesson.id] }
  const authored = (lesson.quiz ?? []).map((q) => resolveAuthored(q, weight)).filter((q) => q !== undefined)
  const taught = taughtRules(lesson, lessons)
  if (taught.length === 0) return authored

  const ranks = recency(history)
  // Until the questions never asked run out, only those are taken.
  let onlyNew = true
  const usable = (key: string) => !onlyNew || !ranks.has(key)
  const unpicked = shuffle(authored, rng).sort(byRecency(ranks, askedKey))
  const pickedAuthored: DrawnQuestion[] = []
  const asked = new Set<string>()
  const verses = new Set<VerseKey>()
  const takeAuthored = (q: DrawnQuestion) => {
    const key = askedKey(q)
    // An example may have asked a tap question's verse and rule already.
    if (asked.has(key)) return
    asked.add(key)
    if (q.kind !== 'choice') verses.add(q.verseKey)
    pickedAuthored.push(q)
  }
  const addAuthored = (limit: number) => {
    while (pickedAuthored.length < limit && unpicked.length > 0 && usable(askedKey(unpicked[0]))) {
      takeAuthored(unpicked.shift()!)
    }
  }
  addAuthored(MAX_AUTHORED)
  // Questions on an ayah already asked about, held back until nothing else is left.
  const repeats: { out: DrawnQuestion[]; source: VerseSource; rule: RuleId }[] = []
  let prefer: 'tap' | 'rule' = 'tap'
  const add = (out: DrawnQuestion[], source: VerseSource, rule: RuleId, repeat = false): void => {
    if (asked.has(spanKey(source.verseKey, rule))) return
    if (!repeat && verses.has(source.verseKey)) {
      repeats.push({ out, source, rule })
      return
    }
    const q = questionFor(source, rule, taught, prefer, rng, weight)
    if (!q) return
    asked.add(spanKey(source.verseKey, rule))
    verses.add(source.verseKey)
    out.push(q)
    prefer = prefer === 'tap' ? 'rule' : 'tap'
  }

  const fromExamples: DrawnQuestion[] = []
  type ExampleItem = { example: ReturnType<typeof allExamples>[number]; rule: RuleId }
  const exampleKey = ({ example, rule }: ExampleItem) => spanKey(example.verseKey, rule)
  const exampleItems = shuffle(
    allExamples(lesson).flatMap((example) => lesson.focusRules.map((rule) => ({ example, rule }))),
    rng,
  ).sort(byRecency(ranks, exampleKey))
  const takeExample = ({ example, rule }: ExampleItem) => {
    const markup = getVerseMarkup(example.verseKey)
    if (markup) add(fromExamples, { verseKey: example.verseKey, markup, marks: example.marks }, rule)
  }
  const addExamples = (limit: number) => {
    while (fromExamples.length < limit && exampleItems.length > 0 && usable(exampleKey(exampleItems[0]))) {
      takeExample(exampleItems.shift()!)
    }
  }

  const drawPool = usesPool(lesson) ? pool : undefined

  // The lesson's own rules the pool can ask, with their verses, shuffled.
  const remaining = new Map(
    poolRules(lesson)
      .filter((rule) => drawPool && poolKeys(drawPool, rule).length > 0)
      .map((rule) => [
        rule,
        shuffle(poolKeys(drawPool!, rule), rng).sort(byRecency(ranks, (key) => spanKey(key, rule))),
      ]),
  )
  const fromPool: DrawnQuestion[] = []
  const takeFromPool = (verseKey: VerseKey, rule: RuleId) =>
    add(fromPool, { verseKey, markup: drawPool!.verses[verseKey] }, rule)
  const addFromPool = (limit: number) => {
    while (fromPool.length < limit) {
      const candidates = [...remaining.keys()].filter((rule) => {
        const next = remaining.get(rule)![0]
        return next !== undefined && usable(spanKey(next, rule))
      })
      if (candidates.length === 0) return
      const rule = pick(candidates, rng)
      takeFromPool(remaining.get(rule)!.shift()!, rule)
    }
  }

  const own = () => fromExamples.length + fromPool.length + pickedAuthored.length
  addExamples(MAX_FROM_EXAMPLES)
  addFromPool(QUIZ_LENGTH - pickedAuthored.length - fromExamples.length)
  addExamples(QUIZ_LENGTH - pickedAuthored.length - fromPool.length)
  addAuthored(QUIZ_LENGTH - fromExamples.length - fromPool.length)

  // Not enough never asked: the rest, whatever its source, least recently asked first.
  onlyNew = false
  const older = [
    ...unpicked.map((q) => ({ key: askedKey(q), take: () => takeAuthored(q) })),
    ...exampleItems.map((item) => ({ key: exampleKey(item), take: () => takeExample(item) })),
    ...[...remaining].flatMap(([rule, keys]) =>
      keys.map((verseKey) => ({ key: spanKey(verseKey, rule), take: () => takeFromPool(verseKey, rule) })),
    ),
  ].sort(byRecency(ranks, (item) => item.key))
  for (const item of older) {
    if (own() >= QUIZ_LENGTH) break
    item.take()
  }
  repeats.sort(byRecency(ranks, ({ source, rule }) => spanKey(source.verseKey, rule)))
  while (own() < QUIZ_LENGTH && repeats.length > 0) {
    const { out, source, rule } = repeats.shift()!
    add(out, source, rule, true)
  }

  return [...fromExamples, ...fromPool, ...pickedAuthored]
}

/** Questions in a full review, when there is enough material: about two quizzes' worth, so that
 *  most rules get one. */
export const REVIEW_LENGTH = 15
/** Authored questions a full review takes before the pool's verses: a few, so it stays mostly ayat. */
export const REVIEW_MAX_AUTHORED = 3

/** A review question, with the lesson to go over if it is answered wrong. */
export type ReviewQuestion = DrawnQuestion & { lessonId: string }

/**
 * One full review (#/review): REVIEW_LENGTH questions on the rules of every lesson, or of those in
 * `learned` only. Up to REVIEW_MAX_AUTHORED authored questions of those lessons, one lesson each
 * where it can, then verses from `pool`: always for one of the rules asked least so far, so no rule
 * dominates, and no ayah twice. As in drawQuiz, a question in `history` comes again only when
 * there is no newer one (for the pool, within the rule), the least recently asked first. More authored questions fill what the pool cannot (no pool, or no
 * rule in scope); the attempt is short if they run out too.
 */
export function drawReview({
  learned,
  pool,
  rng,
  history = [],
  lessons = LESSONS,
}: {
  history?: readonly string[]
  learned?: ReadonlySet<string>
  pool?: QuizPool
  rng: Rng
  lessons?: readonly Lesson[]
}): ReviewQuestion[] {
  const scope = learned ? lessons.filter((l) => learned.has(l.id)) : lessons
  const weight: WeightScope = { taught: scope.some((l) => WEIGHT_LESSONS.includes(l.id)) }
  const taught = [...new Set(scope.flatMap((l) => l.focusRules))].filter((r) => weight.taught || !isWeightRule(r))

  const verses = new Set<VerseKey>()
  const asked = new Map<RuleId, number>()
  const out: ReviewQuestion[] = []
  const add = (question: DrawnQuestion, lessonId: string) => {
    if (question.kind !== 'choice') {
      verses.add(question.verseKey)
      asked.set(question.rule, (asked.get(question.rule) ?? 0) + 1)
    }
    out.push({ ...question, lessonId })
  }

  const ranks = recency(history)
  const authored = shuffle(
    scope.flatMap((lesson) => (lesson.quiz ?? []).map((q) => ({ lesson, q }))),
    rng,
  ).sort(byRecency(ranks, ({ q }) => askedKey(q)))
  // The first pass takes one per lesson and only those never asked; the last one, any.
  const addAuthored = (limit: number, firstPass: boolean) => {
    for (let i = 0; i < authored.length && out.length < limit; ) {
      const { lesson, q } = authored[i]
      if (firstPass && (ranks.has(askedKey(q)) || out.some((o) => o.lessonId === lesson.id))) {
        i++
        continue
      }
      authored.splice(i, 1)
      const question = resolveAuthored(q, { taught: weightTaught(lesson, lessons), letter: ONE_LETTER_LESSONS[lesson.id] })
      if (question && (question.kind === 'choice' || !verses.has(question.verseKey))) add(question, lesson.id)
    }
  }
  addAuthored(REVIEW_MAX_AUTHORED, true)

  // Each askable rule's verses still to try.
  const queues = new Map(
    taught.filter(isPoolRule).map((rule) => [
      rule as RuleId,
      shuffle(pool?.rules[rule] ?? [], rng).sort(byRecency(ranks, (key) => spanKey(key, rule))),
    ]),
  )
  let prefer: 'tap' | 'rule' = 'tap'
  while (out.length < REVIEW_LENGTH) {
    const open = [...queues.keys()].filter((rule) => queues.get(rule)!.length > 0)
    if (open.length === 0) break
    const least = Math.min(...open.map((rule) => asked.get(rule) ?? 0))
    const level = open.filter((r) => (asked.get(r) ?? 0) === least)
    const unasked = level.filter((r) => !ranks.has(spanKey(queues.get(r)![0], r)))
    const rule = pick(unasked.length > 0 ? unasked : level, rng)
    const verseKey = queues.get(rule)!.shift()!
    if (verses.has(verseKey)) continue
    const question = questionFor({ verseKey, markup: pool!.verses[verseKey] }, rule, taught, prefer, rng, weight)
    if (!question) continue
    add(question, lessonTeaching(rule, scope)!.id)
    prefer = prefer === 'tap' ? 'rule' : 'tap'
  }
  addAuthored(REVIEW_LENGTH, false)

  return shuffle(out, rng)
}

