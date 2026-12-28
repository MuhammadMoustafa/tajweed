import { getVerseMarkup } from '../data/quran'
import type { Bilingual } from '../i18n/bilingual'
import { ui, withRuleName } from '../i18n/ui'
import { allExamples, LESSONS } from '../lessons'
import { ruleRunLetters, verseLetters } from '../lessons/quiz'
import type { Lesson, QuizChoiceQuestion, QuizQuestion, VerseKey } from '../lessons/types'
import { derivedMarks, isDerivedRule } from '../tajweed/derived'
import { writesLetter, type ArabicLetter } from '../tajweed/letters'
import type { Mark } from '../tajweed/marks'
import { ALL_RULES, confusableRules, type RuleId } from '../tajweed/rules'
import { DIFFICULTIES, isPoolRule, type Difficulty, type QuizPool } from './pool'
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
 *  rule (a single letter for heavy and light, which belong to each letter), `options` rule ids. */
export interface DrawnRuleQuestion extends VerseSource {
  kind: 'rule'
  prompt: Bilingual
  letters: number[]
  options: RuleId[]
  correctIndex: number
}

/** One question of an attempt, ready to render: generated, or one of the lesson's authored ones. */
export type DrawnQuestion = DrawnTapQuestion | DrawnRuleQuestion | QuizChoiceQuestion

/** Questions per attempt, when there is enough material. */
export const QUIZ_LENGTH = 8
const MAX_AUTHORED = 2
const MAX_FROM_EXAMPLES = 2
/** Review questions on earlier lessons' rules, and the own questions a quiz needs before any. */
export const MAX_EARLIER = 2
export const MIN_OWN_FOR_EARLIER = 4
const MAX_OPTIONS = 4

/** The lessons that teach which letters are heavy and which light, letter by letter. Other lessons
 *  with these focus rules (ra, the lam of Allah) teach a case the pool cannot pick verses for. */
export const WEIGHT_LESSONS: readonly string[] = ['heavy-light', 'tafkhim-levels']
type WeightRule = 'tafkheem' | 'tarqeeq'
const WEIGHT_RULES: readonly RuleId[] = ['tafkheem', 'tarqeeq'] satisfies WeightRule[]
const isWeightRule = (rule: RuleId): rule is WeightRule => WEIGHT_RULES.includes(rule)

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
 * Rules a lesson's quiz may ask about: the focus rules of every lesson up to it in `order`. A
 * lesson without focus rules (e.g. makharij) gets none — only its authored questions.
 */
export function taughtRules(lesson: Lesson, lessons: readonly Lesson[] = LESSONS): RuleId[] {
  if (lesson.focusRules.length === 0) return []
  const rules = lessons.filter((l) => l.order <= lesson.order).flatMap((l) => l.focusRules)
  return [...new Set([...lesson.focusRules, ...rules])]
}

/** Whether a lesson's quiz draws verses from the whole-Quran pool, and so has a difficulty level. */
export const usesPool = (lesson: Lesson, lessons: readonly Lesson[] = LESSONS): boolean =>
  !lesson.quizOnItsSurahs && taughtRules(lesson, lessons).length > 0

/**
 * Options for "which rule?" on a `rule` letter: the rule, then its look-alikes (confusableRules)
 * and then other rules, all among `taught` — never a rule the learner hasn't met — up to
 * MAX_OPTIONS, shuffled. Heavy and light are only offered against each other, and neither they nor
 * a stop sign is offered for another rule, since the letter could have both. Empty when there is
 * nothing to choose between.
 */
export function ruleOptions(rule: RuleId, taught: readonly RuleId[], rng: Rng): RuleId[] {
  const fillers = WEIGHT_RULES.includes(rule)
    ? []
    : shuffle(taught, rng).filter((r) => !WEIGHT_RULES.includes(r) && r !== 'waqf_sign')
  const others = [...confusableRules(rule), ...fillers].filter((r) => r !== rule && taught.includes(r))
  const options = [...new Set([rule, ...others])].slice(0, MAX_OPTIONS)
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

const tapPrompt = (rule: RuleId, weight: WeightScope): Bilingual =>
  isWeightRule(rule)
    ? WEIGHT_PROMPTS[weight.letter ? 'ra' : 'all'][rule]
    : withRuleName(ui.quizTapPrompt, ALL_RULES[rule].name)

/**
 * A question about `rule` on `source`, of the `prefer`red kind when the verse allows it: a tap
 * question needs every letter of the rule, and for an API rule each of its spans to be one letter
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
    found.complete && (isDerivedRule(rule) || runs.every((run) => run.length === 1))
      ? { kind: 'tap', prompt: tapPrompt(rule, weight), ...asked, rule }
      : undefined
  const which = (): DrawnRuleQuestion | undefined => {
    // A letter with a stop sign can have any rule besides.
    const options = rule === 'waqf_sign' ? [] : ruleOptions(rule, taught, rng)
    if (options.length === 0) return undefined
    // The whole span, so the letter that causes the rule shows too. Heavy and light are each
    // letter's own, and their runs are only neighbours that share it: ask about the first.
    const span = pick(rule === 'izhar' ? joinTouching(runs) : runs, rng)
    const letters = isWeightRule(rule) ? span.slice(0, 1) : span
    return { kind: 'rule', prompt: ui.quizRulePrompt, ...asked, letters, options, correctIndex: options.indexOf(rule) }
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

/** The pool's verses for `rule` at `difficulty`, or at the nearest difficulty that has some. */
function tierKeys(pool: QuizPool, rule: RuleId, difficulty: Difficulty): VerseKey[] {
  const tiers = isPoolRule(rule) ? pool.rules[rule] : undefined
  if (!tiers) return []
  const at = DIFFICULTIES.indexOf(difficulty)
  const nearest = [...DIFFICULTIES].sort((a, b) => Math.abs(DIFFICULTIES.indexOf(a) - at) - Math.abs(DIFFICULTIES.indexOf(b) - at))
  return nearest.map((d) => tiers[d]).find((keys) => keys.length > 0) ?? []
}

const questionKey = (q: DrawnQuestion) => (q.kind === 'choice' ? undefined : `${q.verseKey}|${q.kind === 'tap' ? q.rule : q.options[q.correctIndex]}`)

/**
 * One quiz attempt for `lesson`, about QUIZ_LENGTH questions. Its own come first: up to
 * MAX_AUTHORED authored ones, up to MAX_FROM_EXAMPLES from its examples, then verses from `pool`
 * at `difficulty` for its own rules, and more examples and authored ones if the pool has too few.
 * A lesson with MIN_OWN_FOR_EARLIER of its own also reviews up to MAX_EARLIER earlier rules from
 * the pool; no quiz is filled up with other lessons' rules. A lesson without focus rules gets all
 * its authored questions and nothing else; one with `quizOnItsSurahs` gets nothing from the pool
 * (so no review either), and may come up short. An ayah is asked about twice only when the lesson's
 * own material has no other left. All randomness comes from `rng`, so a seed reproduces
 * the attempt.
 */
export function drawQuiz({
  lesson,
  difficulty,
  pool,
  rng,
  lessons = LESSONS,
}: {
  lesson: Lesson
  difficulty: Difficulty
  /** Not needed (and may still be loading) for a lesson that does not use it (usesPool). */
  pool?: QuizPool
  rng: Rng
  lessons?: readonly Lesson[]
}): DrawnQuestion[] {
  const weightKnown = weightTaught(lesson, lessons)
  const weight: WeightScope = { taught: weightKnown, letter: ONE_LETTER_LESSONS[lesson.id] }
  const authored = (lesson.quiz ?? []).map((q) => resolveAuthored(q, weight)).filter((q) => q !== undefined)
  const taught = taughtRules(lesson, lessons)
  if (taught.length === 0) return authored

  const shuffled = shuffle(authored, rng)
  const pickedAuthored = shuffled.slice(0, MAX_AUTHORED)
  const asked = new Set(pickedAuthored.map(questionKey).filter((k) => k !== undefined))
  const verses = new Set<VerseKey>(pickedAuthored.flatMap((q) => (q.kind === 'choice' ? [] : [q.verseKey])))
  // Questions on an ayah already asked about, held back until nothing else is left.
  const repeats: { out: DrawnQuestion[]; source: VerseSource; rule: RuleId }[] = []
  let prefer: 'tap' | 'rule' = 'tap'
  const add = (out: DrawnQuestion[], source: VerseSource, rule: RuleId, repeat = false): void => {
    if (asked.has(`${source.verseKey}|${rule}`)) return
    if (!repeat && verses.has(source.verseKey)) {
      repeats.push({ out, source, rule })
      return
    }
    const q = questionFor(source, rule, taught, prefer, rng, weight)
    if (!q) return
    asked.add(`${source.verseKey}|${rule}`)
    verses.add(source.verseKey)
    out.push(q)
    prefer = prefer === 'tap' ? 'rule' : 'tap'
  }

  const fromExamples: DrawnQuestion[] = []
  const exampleItems = shuffle(
    allExamples(lesson).flatMap((example) => lesson.focusRules.map((rule) => ({ example, rule }))),
    rng,
  )
  const addExamples = (limit: number) => {
    while (fromExamples.length < limit && exampleItems.length > 0) {
      const { example, rule } = exampleItems.shift()!
      const markup = getVerseMarkup(example.verseKey)
      if (markup) add(fromExamples, { verseKey: example.verseKey, markup, marks: example.marks }, rule)
    }
  }

  const drawPool = usesPool(lesson, lessons) ? pool : undefined

  // Rules the pool can ask this learner about, with their verses at this difficulty, shuffled.
  const remaining = new Map(
    taught
      .filter((rule) => drawPool && (weightKnown || !WEIGHT_RULES.includes(rule)) && tierKeys(drawPool, rule, difficulty).length > 0)
      .map((rule) => [rule, shuffle(tierKeys(drawPool!, rule, difficulty), rng)]),
  )
  const available = [...remaining.keys()]
  const current = available.filter(
    (rule) => lesson.focusRules.includes(rule) && (!WEIGHT_RULES.includes(rule) || WEIGHT_LESSONS.includes(lesson.id)),
  )
  const earlier = available.filter((rule) => !lesson.focusRules.includes(rule))
  const addFromPool = (out: DrawnQuestion[], rules: readonly RuleId[], limit: number) => {
    while (out.length < limit) {
      const candidates = rules.filter((rule) => remaining.get(rule)!.length > 0)
      if (candidates.length === 0) return
      const rule = pick(candidates, rng)
      const verseKey = remaining.get(rule)!.shift()!
      add(out, { verseKey, markup: drawPool!.verses[verseKey] }, rule)
    }
  }

  addExamples(MAX_FROM_EXAMPLES)
  const fromPool: DrawnQuestion[] = []
  addFromPool(fromPool, current, QUIZ_LENGTH - MAX_EARLIER - pickedAuthored.length - fromExamples.length)
  addExamples(QUIZ_LENGTH - MAX_EARLIER - pickedAuthored.length - fromPool.length)
  const own = () => fromExamples.length + fromPool.length + pickedAuthored.length
  pickedAuthored.push(...shuffled.slice(MAX_AUTHORED, MAX_AUTHORED + Math.max(0, QUIZ_LENGTH - MAX_EARLIER - own())))
  // Only the lesson's own questions are held back to repeat: review verses are plentiful.
  const addRepeats = (target: number) => {
    while (own() < target && repeats.length > 0) {
      const { out, source, rule } = repeats.shift()!
      add(out, source, rule, true)
    }
  }
  addRepeats(QUIZ_LENGTH - MAX_EARLIER)

  const review: DrawnQuestion[] = []
  if (own() >= MIN_OWN_FOR_EARLIER) addFromPool(review, earlier, MAX_EARLIER)
  // Room the review did not take goes back to the lesson's own rules.
  addFromPool(fromPool, current, fromPool.length + QUIZ_LENGTH - own() - review.length)
  addExamples(fromExamples.length + QUIZ_LENGTH - own() - review.length)
  addRepeats(QUIZ_LENGTH - review.length)

  return [...fromExamples, ...fromPool, ...review, ...pickedAuthored]
}
