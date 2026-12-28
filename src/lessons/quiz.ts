import { segmentsToLetters, type LetterGrapheme } from '../tajweed/graphemes'
import { applyMarks, type Mark } from '../tajweed/marks'
import { parseTajweed } from '../tajweed/parse'
import type { RuleId } from '../tajweed/rules'
import type { Lesson, QuizChoiceQuestion } from './types'

/**
 * Whether a lesson has a quiz page (#/lesson/<id>/quiz): authored questions, or focus rules to
 * draw questions for (src/quiz/draw.ts).
 */
export const hasQuiz = (lesson: Lesson): boolean => (lesson.quiz?.length ?? 0) > 0 || lesson.focusRules.length > 0

/** Visual state of a tappable letter; drives color only (see TajweedText). */
export type SegmentState = 'selected' | 'correct' | 'wrong'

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

/**
 * The stretch of `letters` (indices `start` to `end`, excluding `end`) to show around the letters
 * with the `targets` tapIndexes: whole words only, so nothing is cut inside a word or the target.
 */
export function contextWindow(
  letters: readonly LetterGrapheme[],
  targets: readonly number[],
): { start: number; end: number } {
  // The index in `letters` where each word begins.
  const starts = [0, ...letters.flatMap((l, i) => (l.isSpace ? [i + 1] : []))]
  if (starts.length <= WHOLE_AYAH_WORDS) return { start: 0, end: letters.length }
  const wordOf = (tapIndex: number) => {
    const at = letters.findIndex((l) => l.tapIndex === tapIndex)
    return starts.findLastIndex((start) => start <= at)
  }
  const from = Math.max(0, wordOf(Math.min(...targets)) - CONTEXT_WORDS_BEFORE)
  const after = wordOf(Math.max(...targets)) + CONTEXT_WORDS_AFTER + 1
  // A word's last letter is just before the space that the next word's start follows.
  return { start: starts[from], end: after < starts.length ? starts[after] - 1 : letters.length }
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
