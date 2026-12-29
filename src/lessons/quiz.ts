import { segmentsToLetters, type LetterGrapheme } from '../tajweed/graphemes'
import { applyMarks, type Mark } from '../tajweed/marks'
import { parseTajweed } from '../tajweed/parse'
import type { RuleId } from '../tajweed/rules'
import type { Lesson, LessonExample, QuizChoiceQuestion } from './types'

/**
 * Whether a lesson has a quiz page (#/lesson/<id>/quiz): authored questions, or focus rules to
 * draw questions for (src/quiz/draw.ts).
 */
export const hasQuiz = (lesson: Lesson): boolean => (lesson.quiz?.length ?? 0) > 0 || lesson.focusRules.length > 0

/** Visual state of a tappable letter; drives color only (see TajweedText). */
/** A tap letter's state: picked; a correct letter picked (found) or not (missed); a wrong pick. */
export type SegmentState = 'selected' | 'correct' | 'missed' | 'wrong'

/** A verse's letters (one per grapheme, and the spaces), with `marks` applied to the API's rules. */
export function verseLetters(markup: string, marks?: readonly Mark[]): LetterGrapheme[] {
  const { segments } = parseTajweed(markup)
  return segmentsToLetters(marks && marks.length > 0 ? applyMarks(segments, marks) : segments)
}

/** Words shown before and after the highlighted ones in a "which rule?" excerpt: enough to read
 *  into the place and past it, a couple of lines on a phone. */
export const CONTEXT_WORDS_BEFORE = 3
export const CONTEXT_WORDS_AFTER = 2
/** An ayah of at most this many words is short enough to show whole. */
export const WHOLE_AYAH_WORDS = 10
/** A lesson example whose ayah has at least this many words is long: it is shown as an excerpt
 *  (see exampleExcerpt), never whole unless it says why (`LessonExample.wholeAyah`). */
export const LONG_AYAH_WORDS = 8
/** Colored letters at most this many words apart (first to last, both counted) share one excerpt;
 *  further apart, the example needs its own `excerpt` range. */
export const CLOSE_WORDS = 6

/** How an excerpt keeps an ayah around its target words: `before` and `after` words, and an ayah of
 *  at most `wholeUpTo` words shown whole. */
export interface ExcerptContext {
  before: number
  after: number
  wholeUpTo: number
}
export const QUIZ_CONTEXT: ExcerptContext = { before: CONTEXT_WORDS_BEFORE, after: CONTEXT_WORDS_AFTER, wholeUpTo: WHOLE_AYAH_WORDS }
export const EXAMPLE_CONTEXT: ExcerptContext = { before: 1, after: 1, wholeUpTo: LONG_AYAH_WORDS - 1 }

/** An Arabic letter (not a harakah or a sign): a space-separated piece holding one is a word. */
const ARABIC_LETTER = /[\u0621-\u063A\u0641-\u064A\u0671-\u06D3\u06D5]/

/**
 * A space-separated piece of a verse, as `letters[start..end)`. Only pieces holding a letter are
 * words: the API numbers its words that way (a hizb or waqf sign standing alone is part of a
 * neighbouring word there, so it takes no position of its own).
 */
interface Piece {
  start: number
  end: number
  text: string
}

function piecesOf(letters: readonly LetterGrapheme[]): Piece[] {
  const pieces: Piece[] = []
  let start = 0
  const close = (end: number) => {
    const text = letters
      .slice(start, end)
      .map((l) => l.text)
      .join('')
    pieces.push({ start, end, text })
  }
  letters.forEach((l, i) => {
    if (!l.isSpace) return
    close(i)
    start = i + 1
  })
  close(letters.length)
  return pieces
}

/** The verse's words (pieces holding a letter), in order; word n (1-based) is the API's position n. */
function wordsOf(letters: readonly LetterGrapheme[]): Piece[] {
  return piecesOf(letters).filter((p) => ARABIC_LETTER.test(p.text))
}

/** The plain text of each of a verse's words, in order (the API's word positions 1, 2, …). */
export function verseWordTexts(markup: string): string[] {
  return wordsOf(verseLetters(markup)).map((w) => w.text)
}

/**
 * The piece (see `wordsOf`) each letter is in, numbered in verse order, undefined for a space. Unlike
 * `letterWordPositions`, a piece with no Arabic letter (a small letter standing alone) has a number
 * too, so every tapped letter can be listed.
 */
export function letterPieces(letters: readonly LetterGrapheme[]): (number | undefined)[] {
  const pieces: (number | undefined)[] = letters.map(() => undefined)
  piecesOf(letters).forEach((piece, i) => {
    for (let at = piece.start; at < piece.end; at++) pieces[at] = i
  })
  return pieces
}

/**
 * The API position (1-based) of the word each letter is in, undefined for a space or a sign standing
 * alone: what TajweedText's `recited` word is matched against.
 */
export function letterWordPositions(letters: readonly LetterGrapheme[]): (number | undefined)[] {
  const positions: (number | undefined)[] = letters.map(() => undefined)
  wordsOf(letters).forEach((word, i) => {
    for (let at = word.start; at < word.end; at++) positions[at] = i + 1
  })
  return positions
}

/**
 * The stretch of `letters` (indices `start` to `end`, excluding `end`) to show around the letters
 * with the `targets` tapIndexes: whole words only, so nothing is cut inside a word or the target.
 * `around` says how many words to keep either side (QUIZ_CONTEXT for a "which rule?" question,
 * EXAMPLE_CONTEXT for a lesson example).
 */
export function contextWindow(
  letters: readonly LetterGrapheme[],
  targets: readonly number[],
  around: ExcerptContext = QUIZ_CONTEXT,
): { start: number; end: number } {
  const words = wordsOf(letters)
  if (words.length <= around.wholeUpTo) return { start: 0, end: letters.length }
  // The index in `words` of the word a target letter is in (a sign standing alone belongs to the word before it).
  const wordOf = (tapIndex: number) => {
    const at = letters.findIndex((l) => l.tapIndex === tapIndex)
    return Math.max(0, words.findLastIndex((w) => w.start <= at))
  }
  const from = Math.max(0, wordOf(Math.min(...targets)) - around.before)
  const after = wordOf(Math.max(...targets)) + around.after + 1
  // A word's last letter is just before the space that the next word's start follows.
  return {
    start: from === 0 ? 0 : words[from].start,
    end: after < words.length ? words[after].start - 1 : letters.length,
  }
}

/**
 * The part of a lesson example to show instead of the whole ayah: its letters `start`..`end` (see
 * contextWindow) and the API positions of the words in it (1-based). Undefined: the whole ayah is
 * shown.
 *
 * - An `excerpt` range given on the example is shown as it is.
 * - Otherwise a long ayah (LONG_AYAH_WORDS) whose colored letters all sit in words at most
 *   CLOSE_WORDS apart is shown from one word before the first of them to one after the last.
 *
 * Read from the markup and marks exactly as TajweedText colors them.
 */
export function exampleExcerpt(
  markup: string,
  highlight: readonly RuleId[],
  example: Pick<LessonExample, 'marks' | 'excerpt'>,
): { start: number; end: number; positions: number[] } | undefined {
  const letters = verseLetters(markup, example.marks)
  const words = wordsOf(letters)
  let range: { start: number; end: number }
  if (example.excerpt) {
    const { from, to } = example.excerpt
    if (!(from >= 1 && to >= from && to <= words.length)) {
      throw new Error(`excerpt ${from}-${to} is outside the ayah's ${words.length} words`)
    }
    range = { start: words[from - 1].start, end: words[to - 1].end }
  } else {
    if (words.length <= EXAMPLE_CONTEXT.wholeUpTo) return undefined
    const colored = letters.flatMap((l, i) => (!l.isSpace && l.rule && highlight.includes(l.rule) ? [i] : []))
    if (colored.length === 0) return undefined
    // The word each colored letter is in; a colored sign standing alone is in no word.
    const owners = colored.map((at) => words.findIndex((w) => w.start <= at && at < w.end))
    if (owners.some((word) => word === -1)) return undefined
    if (Math.max(...owners) - Math.min(...owners) + 1 > CLOSE_WORDS) return undefined
    range = contextWindow(
      letters,
      colored.map((i) => letters[i].tapIndex as number),
      EXAMPLE_CONTEXT,
    )
  }
  const { start, end } = range
  if (start === 0 && end === letters.length) return undefined
  const positions = words.flatMap((w, i) => (w.start >= start && w.end <= end ? [i + 1] : []))
  return { start, end, positions }
}

/**
 * The letters of every run of `rule` in a verse, as `tapIndex` lists in reading order: one list
 * per rule span of the markup (or per mark). The API sometimes tags a noon with the letter after
 * it (ikhfa, idgham), so a run can hold more than one letter. `unplaced` counts runs that hold no
 * letter at all — a span of only harakat or signs, which no letter tap can answer — so callers
 * can skip such a verse. Reuses `parseTajweed`/`applyMarks` — the only places verse markup/marks
 * are interpreted.
 */
export function ruleRunLetters(
  markup: string,
  rule: RuleId,
  marks?: readonly Mark[],
): { runs: number[][]; unplaced: number } {
  const { segments } = parseTajweed(markup)
  const ruled = marks && marks.length > 0 ? applyMarks(segments, marks) : segments
  const bySegment = new Map<number, number[]>()
  for (const letter of segmentsToLetters(ruled)) {
    if (letter.tapIndex === undefined || letter.rule !== rule) continue
    const run = bySegment.get(letter.segment)
    if (run) run.push(letter.tapIndex)
    else bySegment.set(letter.segment, [letter.tapIndex])
  }
  const spans = ruled.filter((seg) => seg.rule === rule).length
  return { runs: [...bySegment.values()], unplaced: spans - bySegment.size }
}

/**
 * The correct answers for a "tap the letters" question: the `tapIndex` of every letter (grapheme)
 * whose rule matches — never a whole rule run. For a custom rule (one the API markup doesn't tag),
 * pass the question's `marks` so they're applied before splitting into letters. The answer is
 * derived from the real verse rather than hand-picked.
 */
export function tapCorrectIndices(markup: string, rule: RuleId, marks?: readonly Mark[]): number[] {
  return ruleRunLetters(markup, rule, marks).runs.flat()
}

/** A tap answer is correct only when the tapped letters are exactly the correct ones. */
export function isTapAnswerCorrect(selected: ReadonlySet<number>, correct: readonly number[]): boolean {
  return selected.size === correct.length && correct.every((i) => selected.has(i))
}

export function isChoiceAnswerCorrect(question: Pick<QuizChoiceQuestion, 'correctIndex'>, selectedIndex: number | undefined): boolean {
  return selectedIndex === question.correctIndex
}

export function scoreQuiz(results: readonly boolean[]): { correct: number; total: number } {
  return { correct: results.filter(Boolean).length, total: results.length }
}
