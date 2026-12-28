import type { RuleId } from './rules'

const GRAPHEMES = new Intl.Segmenter('ar', { granularity: 'grapheme' })

export interface TextGrapheme {
  /** The grapheme cluster's text (a base letter plus any harakat/shadda/sukun it carries). */
  segment: string
  /** Character offset into the source text. */
  index: number
}

/** A tatweel holding only the vowel of the letter before it (the mushaf stretches kalla this way). */
const CARRIED_VOWEL = /^\u0640[\u064B-\u0652\u06E1]+$/

/**
 * Splits `text` into grapheme clusters via `Intl.Segmenter`, so a letter stays joined with any
 * harakat/shadda/sukun it carries as a single unit, including a vowel the mushaf writes on a
 * tatweel after it. The only place this app calls `Intl.Segmenter` — everything that needs
 * grapheme boundaries (hand-placed marks, letter-level quiz targets) goes through this function.
 */
export function splitGraphemes(text: string): TextGrapheme[] {
  const letters: TextGrapheme[] = []
  for (const { segment, index } of GRAPHEMES.segment(text)) {
    const before = letters.at(-1)
    if (before && CARRIED_VOWEL.test(segment)) before.segment += segment
    else letters.push({ segment, index })
  }
  return letters
}

/** The small letters the mushaf writes as marks on the letter before: alif, high ya and high noon. */
export const SMALL_LETTER_MARK = /[\u0670\u06E7\u06E8]/
/** A span's first small letter, when only marks come before it there. */
const LEADING_SMALL_LETTER = /^(\p{M}*?)(?=[\u0670\u06E7\u06E8])/u

/**
 * `text` of a coloured span, so that a small letter it starts with takes the colour: a browser
 * paints a mark in its letter's colour unless an invisible word joiner separates the two (which
 * changes nothing in the shaping). Only for display: the joiner is never part of the text.
 */
export const colorableText = (text: string): string => text.replace(LEADING_SMALL_LETTER, '$1\u2060')

interface RuledSegment {
  text: string
  rule?: RuleId
}

export interface LetterGrapheme {
  /** The letter's text (with any harakat), or a single space. */
  text: string
  rule?: RuleId
  /** A literal space between words — always rendered, never a tap target. */
  isSpace: boolean
  /** 0-based index among only the non-space letters; `undefined` for a space. This is the id a
   *  "tap the letters" quiz question uses for selection/correctness — spaces never get one. */
  tapIndex?: number
  /** Index (into the input segments) of the segment holding the letter's base character, so a
   *  letter can be traced back to the rule run it came from (see `ruleRunLetters`). */
  segment: number
}

/**
 * Splits already-ruled segments (from `parseTajweed` and/or `applyMarks`) into one entry per
 * grapheme, so each letter — not each rule run — can be its own quiz tap target. Graphemes are
 * taken over the whole verse, not per segment: the API sometimes tags a letter but leaves its
 * harakah in the next segment (112:1 tags د but not its tanween), and splitting per segment would
 * make that lone mark its own target. A letter takes the rule of its base character, or when that
 * has none, the rule of a small letter written on it (the natural madd of the small alif). Spaces stay
 * in the list, in order, so rendering can reproduce them exactly, but are flagged `isSpace` and
 * never get a `tapIndex`.
 */
export function segmentsToLetters(segments: readonly RuledSegment[]): LetterGrapheme[] {
  const segmentAt: number[] = []
  segments.forEach((seg, s) => {
    for (let i = 0; i < seg.text.length; i++) segmentAt.push(s)
  })
  const text = segments.map((seg) => seg.text).join('')

  const letters: LetterGrapheme[] = []
  let tapIndex = 0
  for (const { segment, index } of splitGraphemes(text)) {
    const isSpace = segment === ' '
    let at = segmentAt[index]
    if (!segments[at].rule) {
      const mark = segment.search(SMALL_LETTER_MARK)
      if (mark > 0 && segments[segmentAt[index + mark]].rule) at = segmentAt[index + mark]
    }
    const rule = segments[at].rule
    letters.push({
      text: segment,
      ...(rule ? { rule } : {}),
      isSpace,
      tapIndex: isSpace ? undefined : tapIndex++,
      segment: at,
    })
  }
  return letters
}
