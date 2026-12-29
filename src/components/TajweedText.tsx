import { Fragment, useMemo, type ReactNode } from 'react'
import { useLocale } from '../i18n/LocaleProvider'
import { letterPieces, letterWordPositions, type SegmentState } from '../lessons/quiz'
import { colorableText, segmentsToLetters } from '../tajweed/graphemes'
import { applyMarks, type Mark } from '../tajweed/marks'
import { parseTajweed } from '../tajweed/parse'
import { ALL_RULES, type RuleId } from '../tajweed/rules'

const STATE_COLOR_TOKEN: Record<SegmentState, string> = {
  selected: 'quiz-selected',
  correct: 'quiz-correct',
  missed: 'quiz-missed',
  wrong: 'quiz-wrong',
}

interface InteractiveProps {
  /** Letter `tapIndex`es currently tapped. */
  selected: ReadonlySet<number>
  onToggle: (index: number) => void
  /** Overrides the plain "selected" color once an answer is checked (correct/wrong per letter). */
  stateOf?: (index: number) => SegmentState | undefined
}

interface Props {
  markup: string
  /** Only these rules are colored; omit to color every rule. Ignored when `interactive` is set. */
  highlight?: readonly RuleId[]
  /**
   * Hand-placed highlights for rules the API markup doesn't tag; see src/tajweed/marks.ts. Applied
   * before splitting into letters, so a `interactive` tap question's `marks` (for a custom-rule
   * question) land on the exact same letters `tapCorrectIndices` used to score it.
   */
  marks?: readonly Mark[]
  /**
   * Quiz tap mode: every letter (grapheme) becomes its own tappable target; spaces are rendered
   * but never tappable. Color shows selection/correct/wrong state only — never the underlying
   * rule, so the answer isn't given away before checking.
   */
  interactive?: InteractiveProps
  /**
   * Quiz "which rule?" mode: only the letters with these `tapIndex`es (one stretch of the verse)
   * are colored, in the neutral quiz-target color (never their rule's color, which would give the
   * answer away).
   */
  target?: readonly number[]
  /**
   * Only these letters (whole words, see `contextWindow` and `exampleExcerpt`), "…" where cut: with
   * `target` (a "which rule?" question), or alone (a lesson example, its rule spans colored as usual).
   */
  excerpt?: { start: number; end: number }
  /**
   * The word at this API position (1-based) gets the band behind it (`.recited-word`, the word
   * being recited in a lesson example's audio). Only its background changes: the letters, their rule
   * colors and the word's joining stay as they are.
   */
  recited?: number
  /**
   * Quiz feedback (Quiz.tsx TapQuestion): one group of a tap answer. Only the words (pieces, see
   * `letterPieces`) holding a `marked` letter (tapIndex), in verse order, each once; in them only the
   * marked letters take the state's color. Color only, as everywhere here.
   */
  answerWords?: { state: Exclude<SegmentState, 'selected'>; marked: readonly number[] }
}

/**
 * Renders Quran text with tajweed coloring. Rule spans and letter-tap spans change ONLY `color` —
 * any font, size, spacing or padding change inside a word breaks Arabic letter joining.
 */
export function TajweedText({ markup, highlight, marks, interactive, target, excerpt, recited, answerWords }: Props) {
  const { t } = useLocale()
  const parsed = useMemo(() => parseTajweed(markup), [markup])
  const segments = useMemo(
    () => (marks && marks.length > 0 ? applyMarks(parsed.segments, marks) : parsed.segments),
    [parsed.segments, marks],
  )
  const byLetter =
    interactive !== undefined || target !== undefined || excerpt !== undefined || recited !== undefined || answerWords !== undefined
  const letters = useMemo(() => (byLetter ? segmentsToLetters(segments) : []), [segments, byLetter])
  const wordOf = useMemo(() => letterWordPositions(letters), [letters])
  const pieceOf = useMemo(() => letterPieces(letters), [letters])
  const { ayahNumber, nextStart } = parsed
  // Where the ayah number goes when the next ayah's words follow it: before this letter.
  const numberAt = useMemo(() => {
    if (nextStart === undefined) return undefined
    let offset = 0
    return letters.findIndex((l) => {
      const at = offset
      offset += l.text.length
      return at >= nextStart
    })
  }, [letters, nextStart])
  // The mushaf font draws the digits as the ornament that ends an ayah.
  const number = ayahNumber && <span className="ayah-number">{ayahNumber}</span>
  // A letter's text, after the ayah number where it starts the next ayah; the space before the
  // number does not break, which keeps it on the ayah's last line.
  const spaceText = (text: string, at: number) => (at + 1 === numberAt ? '\u00A0' : text)
  const cutBefore = excerpt !== undefined && excerpt.start > 0
  const cutAfter = excerpt !== undefined && excerpt.end < letters.length

  // One span from the first target letter to the last, so it is never split (nor its joining).
  const targeted = () => {
    const shown = letters.slice(excerpt?.start ?? 0, excerpt?.end ?? letters.length)
    const isTarget = (l: (typeof letters)[number]) => l.tapIndex !== undefined && target!.includes(l.tapIndex)
    const first = shown.findIndex(isTarget)
    const end = shown.findLastIndex(isTarget) + 1
    const start = excerpt?.start ?? 0
    const text = (from: number, to: number): ReactNode => {
      const join = (a: number, b: number) => shown.slice(a, b).map((l, i) => spaceText(l.text, start + a + i)).join('')
      const at = numberAt === undefined ? -1 : numberAt - start
      return at >= from && at < to ? (
        <>
          {join(from, at)}
          {number} {join(at, to)}
        </>
      ) : (
        join(from, to)
      )
    }
    return (
      <>
        {cutBefore && '… '}
        {text(0, first)}
        <span className="quiz-target" style={{ color: 'var(--tj-quiz-target)' }}>
          {text(first, end)}
        </span>
        {text(end, shown.length)}
        {cutAfter && ' …'}
      </>
    )
  }

  // The pieces holding a marked letter, each once in verse order, as spans set apart from each other;
  // in each, a run of marked letters takes the state's color and every other letter stays plain. Runs
  // never cut a word's joining: only color changes, and a rule span is not drawn here.
  const answerWordsView = (marked: readonly number[], state: Exclude<SegmentState, 'selected'>) => {
    const shown = new Set(letters.flatMap((l, at) => (l.tapIndex !== undefined && marked.includes(l.tapIndex) ? [pieceOf[at]] : [])))
    const words: { piece: number; runs: { marked: boolean; text: string }[] }[] = []
    letters.forEach((letter, at) => {
      const piece = pieceOf[at]
      if (piece === undefined || !shown.has(piece)) return
      let word = words.at(-1)
      if (!word || word.piece !== piece) words.push((word = { piece, runs: [] }))
      const isMarked = letter.tapIndex !== undefined && marked.includes(letter.tapIndex)
      const last = word.runs.at(-1)
      if (last && last.marked === isMarked) last.text += letter.text
      else word.runs.push({ marked: isMarked, text: letter.text })
    })
    // A space between words for screen readers and copying; the gap that shows is the CSS margin.
    return words.map((word, w) => (
      <Fragment key={word.piece}>
        {w > 0 && ' '}
        <span className="answer-word">
          {word.runs.map((run, i) =>
            run.marked ? (
              <span key={i} style={{ color: `var(--tj-${STATE_COLOR_TOKEN[state]})` }}>
                {colorableText(run.text)}
              </span>
            ) : (
              <Fragment key={i}>{run.text}</Fragment>
            ),
          )}
        </span>
      </Fragment>
    ))
  }

  // A rule span, colored when `highlight` includes its rule; any other text is plain.
  const ruled = (key: number, text: string, rule: RuleId | undefined) =>
    !rule || (highlight && !highlight.includes(rule)) ? (
      text
    ) : (
      <span key={key} style={{ color: `var(--tj-${ALL_RULES[rule].color})` }} title={t(ALL_RULES[rule].name)}>
        {colorableText(text)}
      </span>
    )

  // The letters `from`..`to` in blocks of one word (or of the spaces between words), each in runs of
  // one rule span; the recited word's block is wrapped in the band. A rule span never crosses a word
  // here, so the band sits on whole words.
  const wordBlocks = (from: number, to: number) => {
    const blocks: { word: number | undefined; runs: { segment: number; text: string }[] }[] = []
    for (let at = from; at < to; at++) {
      const letter = letters[at]
      let block = blocks.at(-1)
      if (!block || block.word !== wordOf[at]) {
        block = { word: wordOf[at], runs: [] }
        blocks.push(block)
      }
      const run = block.runs.at(-1)
      if (run && run.segment === letter.segment) run.text += letter.text
      else block.runs.push({ segment: letter.segment, text: letter.text })
    }
    return blocks.map((block, i) => {
      const body = block.runs.map((run, j) => ruled(j, run.text, segments[run.segment].rule))
      return block.word !== undefined && block.word === recited ? (
        <span key={i} className="recited-word">
          {body}
        </span>
      ) : (
        <Fragment key={i}>{body}</Fragment>
      )
    })
  }

  return (
    <p className="quran" lang="ar" dir="rtl">
      {interactive
        ? letters.map((letter, i) => {
            if (letter.isSpace) return spaceText(letter.text, i)
            const index = letter.tapIndex as number
            const state = interactive.stateOf?.(index) ?? (interactive.selected.has(index) ? 'selected' : undefined)
            const tap = (
              <span
                key={i}
                role="button"
                tabIndex={0}
                aria-pressed={interactive.selected.has(index)}
                className="tap"
                style={state ? { color: `var(--tj-${STATE_COLOR_TOKEN[state]})` } : undefined}
                onClick={() => interactive.onToggle(index)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return
                  e.preventDefault()
                  interactive.onToggle(index)
                }}
              >
                {letter.text}
              </span>
            )
            return i === numberAt ? (
              <Fragment key={i}>
                {number} {tap}
              </Fragment>
            ) : (
              tap
            )
          })
        : answerWords !== undefined
          ? answerWordsView(answerWords.marked, answerWords.state)
          : target !== undefined
            ? targeted()
            : excerpt !== undefined
              ? (
                <>
                  {cutBefore && '… '}
                  {wordBlocks(excerpt.start, excerpt.end)}
                  {cutAfter && ' …'}
                </>
              )
              : recited !== undefined
                ? wordBlocks(0, letters.length)
                : segments.map((seg, i) => ruled(i, seg.text, seg.rule))}
      {!cutAfter && answerWords === undefined &&
        // A no-break space keeps the number on the ayah's last line; next words are cut short.
        (nextStart !== undefined ? ' …' : ayahNumber && <span className="ayah-number">{'\u00A0' + ayahNumber}</span>)}
    </p>
  )
}
