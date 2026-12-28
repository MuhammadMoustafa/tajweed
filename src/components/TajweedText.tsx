import { useMemo } from 'react'
import { useLocale } from '../i18n/LocaleProvider'
import type { SegmentState } from '../lessons/quiz'
import { colorableText, segmentsToLetters } from '../tajweed/graphemes'
import { applyMarks, type Mark } from '../tajweed/marks'
import { parseTajweed } from '../tajweed/parse'
import { ALL_RULES, type RuleId } from '../tajweed/rules'

const STATE_COLOR_TOKEN: Record<SegmentState, string> = {
  selected: 'quiz-selected',
  correct: 'quiz-correct',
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
  /** With `target`: show only these letters (whole words, see `contextWindow`), "…" where cut. */
  excerpt?: { start: number; end: number }
}

/**
 * Renders Quran text with tajweed coloring. Rule spans and letter-tap spans change ONLY `color` —
 * any font, size, spacing or padding change inside a word breaks Arabic letter joining.
 */
export function TajweedText({ markup, highlight, marks, interactive, target, excerpt }: Props) {
  const { t } = useLocale()
  const parsed = useMemo(() => parseTajweed(markup), [markup])
  const segments = useMemo(
    () => (marks && marks.length > 0 ? applyMarks(parsed.segments, marks) : parsed.segments),
    [parsed.segments, marks],
  )
  const byLetter = interactive !== undefined || target !== undefined
  const letters = useMemo(() => (byLetter ? segmentsToLetters(segments) : []), [segments, byLetter])
  const { ayahNumber } = parsed
  const cutBefore = excerpt !== undefined && excerpt.start > 0
  const cutAfter = excerpt !== undefined && excerpt.end < letters.length

  // One span from the first target letter to the last, so it is never split (nor its joining).
  const targeted = () => {
    const shown = letters.slice(excerpt?.start ?? 0, excerpt?.end ?? letters.length)
    const isTarget = (l: (typeof letters)[number]) => l.tapIndex !== undefined && target!.includes(l.tapIndex)
    const first = shown.findIndex(isTarget)
    const end = shown.findLastIndex(isTarget) + 1
    const text = (from: number, to: number) => shown.slice(from, to).map((l) => l.text).join('')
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

  return (
    <p className="quran" lang="ar" dir="rtl">
      {interactive
        ? letters.map((letter, i) => {
            if (letter.isSpace) return letter.text
            const index = letter.tapIndex as number
            const state = interactive.stateOf?.(index) ?? (interactive.selected.has(index) ? 'selected' : undefined)
            return (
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
          })
        : target !== undefined
          ? targeted()
          : segments.map((seg, i) => {
              if (!seg.rule || (highlight && !highlight.includes(seg.rule))) return seg.text
              const rule = ALL_RULES[seg.rule]
              return (
                <span key={i} style={{ color: `var(--tj-${rule.color})` }} title={t(rule.name)}>
                  {colorableText(seg.text)}
                </span>
              )
            })}
      {/* The mushaf font draws the digits as the ornament that ends an ayah; a no-break space
          keeps it on the ayah's last line. */}
      {ayahNumber && !cutAfter && <span className="ayah-number">{'\u00A0' + ayahNumber}</span>}
    </p>
  )
}
