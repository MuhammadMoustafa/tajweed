import { isTajweedRuleId, type TajweedRuleId } from './rules'

export interface TajweedSegment {
  text: string
  /** Innermost rule wins when tags are nested (the API nests e.g. `slnt` inside `madda_obligatory`). */
  rule?: TajweedRuleId
}

export interface ParsedAyah {
  segments: TajweedSegment[]
  /** Ayah number as printed in Arabic-Indic digits, from `<span class=end>`. */
  ayahNumber?: string
  /** For markup that runs on past its ayah number into the next ayah's first words (derived.ts
   *  askedMarkup): the offset in the segments' text where those words start. */
  nextStart?: number
}

const TAG = /<(\/?)(tajweed|span)(?:\s+class=([\w-]+))?>/g

/**
 * Parse the Quran Foundation tajweed markup (`text_uthmani_tajweed`'s tags, over the mushaf text
 * once fetched) into plain segments.
 * We never render the API string as HTML; this is the only place its markup is interpreted.
 */
export function parseTajweed(markup: string): ParsedAyah {
  const segments: TajweedSegment[] = []
  const stack: (TajweedRuleId | null)[] = []
  let inEnd = false
  let ayahNumber: string | undefined
  let last = 0
  let length = 0
  let endAt: number | undefined

  const push = (text: string) => {
    if (!text) return
    if (inEnd) {
      ayahNumber = (ayahNumber ?? '') + text
      return
    }
    length += text.length
    const rule = [...stack].reverse().find((r): r is TajweedRuleId => r !== null)
    const prev = segments.at(-1)
    if (prev && prev.rule === rule) prev.text += text
    else segments.push(rule ? { text, rule } : { text })
  }

  for (const match of markup.matchAll(TAG)) {
    push(markup.slice(last, match.index))
    last = match.index + match[0].length
    const [, closing, tag, cls] = match
    if (tag === 'span') {
      inEnd = !closing && cls === 'end'
      if (inEnd) endAt = length
    } else if (closing) {
      stack.pop()
    } else {
      stack.push(cls && isTajweedRuleId(cls) ? cls : null)
    }
  }
  push(markup.slice(last))

  const tail = segments.at(-1)
  if (tail && !tail.rule) {
    tail.text = tail.text.trimEnd()
    if (!tail.text) segments.pop()
  }
  const total = segments.reduce((sum, s) => sum + s.text.length, 0)
  return { segments, ayahNumber: ayahNumber?.trim(), ...(endAt !== undefined && endAt < total ? { nextStart: endAt } : {}) }
}

/** The markup of a verse's first `count` words (split on spaces), never including its ayah number. */
export function leadingWords(markup: string, count: number): string {
  let words = 1
  let last = 0
  for (const match of [...markup.matchAll(TAG), undefined]) {
    const to = match?.index ?? markup.length
    for (let at = last; at < to; at++) {
      if (markup[at] === ' ' && words++ === count) return markup.slice(0, at)
    }
    if (!match || (!match[1] && match[3] === 'end')) return markup.slice(0, to).trimEnd()
    last = match.index + match[0].length
  }
  return markup
}
