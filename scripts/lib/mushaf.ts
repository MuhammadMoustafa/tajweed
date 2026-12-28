/**
 * Moves the API's tajweed rule tags (`text_uthmani_tajweed`) onto the mushaf text
 * (`text_qpc_hafs`, the King Fahd Complex's), giving the same `<tajweed class=…>` markup over the
 * text the app shows. The one owner of that alignment: the two texts spell some things
 * differently (the small alif, undotted ya, sukun and tanween signs, tatweel, mark order), so
 * characters are matched by what they write and each rule span follows its characters. It throws,
 * naming the ayah and rule, when a span cannot be kept.
 */
import { WAQF_SIGN } from '../../src/tajweed/derived.ts'
import { parseTajweed } from '../../src/tajweed/parse.ts'
import type { TajweedRuleId } from '../../src/tajweed/rules.ts'

/** Characters the two texts use for one thing: tajweed text → mushaf text (matched, not replaced). */
const WRITTEN_AS: Readonly<Record<string, string>> = {
  '\u0672': '\u0670', // small alif
  '\u064A': '\u0649', // ya, dotless at a word's end in the mushaf
  '\u066E': '\u0649',
  '\u0640': '\u0649', // tatweel under a hamza or small letter: the mushaf's undotted seat
  '\u0652': '\u06E1', // sukun
  '\u0657': '\u064B', // the mushaf's "open" tanween, fatha, damma and kasra
  '\u065E': '\u064C',
  '\u0656': '\u064D',
  '\u06DF': '\u06E0', // silent-letter circle
  '\u0654': '\u0621', // hamza
}

/** A sign an insertion may take the rule of its letter for: harakat, shadda, sukun, maddah, hamza
 *  and the small alif; never a waqf sign, which is no part of a rule. */
const LETTER_SIGN = /^[\u064B-\u065F\u0670\u06E1]$/
const MARK = /^\p{M}$/u
/** The alignment's table is the product of the two lengths: longer than any ayah (2:282, the
 *  longest, is well under this) is a broken or hostile response. */
const MAX_AYAH_CHARS = 4000

interface Char {
  /** The character as written in its own text. */
  c: string
  /** What it writes, for matching. */
  key: string
  /** Its place in its own text. */
  at: number
}

/**
 * `text`'s characters in an order both texts agree on: a tanween fatha (or the fatha and small
 * meem of one before ba) before the alif it is written with, and the marks on one letter sorted
 * (shadda and vowel, maddah and small alif).
 */
function comparable(text: readonly string[]): Char[] {
  const chars = text.map((c, at) => ({ c, key: WRITTEN_AS[c] ?? c, at }))
  for (let i = 0; i + 1 < chars.length; i++) {
    if (chars[i].key !== '\u0627' && chars[i].key !== '\u0649') continue
    const marks = chars[i + 1].key === '\u064B' ? 1 : chars[i + 1].key === '\u064E' && chars[i + 2]?.key === '\u06E2' ? 2 : 0
    if (marks > 0) chars.splice(i, marks + 1, ...chars.slice(i + 1, i + 1 + marks), chars[i])
    i += marks
  }
  for (let start = 0; start < chars.length; ) {
    let end = start
    while (end < chars.length && MARK.test(chars[end].key)) end++
    if (end > start) chars.splice(start, end - start, ...chars.slice(start, end).sort((a, b) => a.key.localeCompare(b.key)))
    start = end + 1
  }
  return chars
}

/** Weight of a matched pair: the same character beats one that only writes the same thing. */
const match = (a: Char, b: Char) => (a.key !== b.key ? 0 : a.c === b.c ? 3 : 2)

/** For each mushaf character, the index of the tajweed character it matches (a weighted longest
 *  common subsequence), or undefined for one only the mushaf has. */
function align(source: readonly string[], target: readonly string[]): (number | undefined)[] {
  const a = comparable(source)
  const b = comparable(target)
  const best = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1))
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      const w = match(a[i], b[j])
      best[i][j] = Math.max(best[i + 1][j], best[i][j + 1], w > 0 ? best[i + 1][j + 1] + w : 0)
    }
  }
  const result: (number | undefined)[] = new Array(target.length).fill(undefined)
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    const w = match(a[i], b[j])
    if (w > 0 && best[i][j] === best[i + 1][j + 1] + w) {
      result[b[j].at] = a[i].at
      i++
      j++
    } else if (best[i + 1][j] >= best[i][j + 1]) i++
    else j++
  }
  return result
}

/** The mushaf text and its ayah number, which the API writes after it (with a no-break space). */
function splitAyahNumber(mushaf: string, verseKey: string): { body: string; number: string } {
  const found = /^(.*?)\s+([\u0660-\u0669]+)\s*$/s.exec(mushaf)
  if (!found) throw new Error(`${verseKey}: mushaf text does not end with its ayah number`)
  // A no-break space inside the ayah (after the hizb sign) splits words like any other.
  return { body: found[1].replace(/\u00A0/g, ' '), number: found[2] }
}

/** `markup`'s tajweed rules on `mushaf` (the same ayah's text_qpc_hafs), as the same markup. */
export function toMushafMarkup(markup: string, mushaf: string, verseKey: string): string {
  const { segments: tagged, ayahNumber } = parseTajweed(markup)
  // A stop sign is no part of a rule: where the API's tag runs on over one (after a nested tag),
  // that stretch carries no rule. The mushaf's signs are its own and differ from the API's.
  const segments = tagged.map((s) => ([...s.text].every((c) => c === ' ' || c === '\u200C' || WAQF_SIGN.test(c)) ? { text: s.text } : s))
  const { body, number } = splitAyahNumber(mushaf, verseKey)
  if (number !== ayahNumber) throw new Error(`${verseKey}: ayah number ${number} in the mushaf text, ${ayahNumber} in the tajweed text`)

  // The tajweed text, each character with its segment; the zero-width non-joiner is not text.
  const source = segments.flatMap((s, segment) => [...s.text.replace(/\u200C/g, '')].map((c) => ({ c, segment })))
  const chars = [...body]
  if (Math.max(source.length, chars.length) > MAX_AYAH_CHARS) throw new Error(`${verseKey}: longer than any ayah`)
  const from = align(source.map((s) => s.c), chars)
  /** Each mushaf character's source segment. */
  const segmentOf: (number | undefined)[] = from.map((i) => (i === undefined ? undefined : source[i].segment))
  for (let j = 1; j < chars.length; j++) {
    const before = segmentOf[j - 1]
    if (from[j] !== undefined || before === undefined) continue
    if (LETTER_SIGN.test(chars[j]) || before === segmentOf[j + 1]) segmentOf[j] = before
  }

  const ruleOf = (segment: number | undefined): TajweedRuleId | undefined =>
    segment === undefined ? undefined : segments[segment].rule
  segments.forEach(({ rule }, s) => {
    if (rule && !segmentOf.includes(s)) throw new Error(`${verseKey}: the ${rule} span has no character in the mushaf text`)
  })

  const runs: { segment: number | undefined; rule: TajweedRuleId | undefined; text: string }[] = []
  chars.forEach((c, j) => {
    const rule = ruleOf(segmentOf[j])
    const segment = rule ? segmentOf[j] : undefined
    const last = runs.at(-1)
    if (last && last.segment === segment) last.text += c
    else runs.push({ segment, rule, text: c })
  })
  const text = runs.map((r) => (r.rule ? `<tajweed class=${r.rule}>${r.text}</tajweed>` : r.text)).join('')
  const result = `${text} <span class=end>${number}</span>`

  // Every rule span of the tajweed text is still a span of its own.
  const spans = (list: typeof segments) => list.filter((s) => s.rule).map((s) => s.rule).join(' ')
  const before = spans(segments)
  const after = spans(parseTajweed(result).segments)
  if (before !== after) throw new Error(`${verseKey}: rule spans [${before}] became [${after}]`)
  return result
}
