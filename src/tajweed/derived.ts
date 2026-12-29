/**
 * Rules the API markup never tags but that can be read off the Uthmani orthography exactly:
 * izhar (halqi and shafawi), waqf signs, and heavy/light letters. The result is always complete
 * (every letter of the verse that has the rule), as a "tap the letters" answer must be. Where a
 * verse holds a letter whose answer is not certain (ra, the hamzat al-wasl starting a verse, a
 * madd letter after a heavy letter, a merge this module cannot judge) the whole verse is refused.
 * Not teacher-checked.
 */
import { nextAyahKey } from '../data/quran'
import type { VerseKey } from '../lessons/types'
import { splitGraphemes, type LetterGrapheme } from './graphemes'
import { SUKUN, writesLetter } from './letters'
import type { Mark } from './marks'
import { leadingWords, parseTajweed } from './parse'
import type { CustomRuleId, MaddKind, RuleId, TajweedRuleId } from './rules'

export const DERIVED_RULE_IDS = ['izhar', 'izhar_shafawi', 'waqf_sign', 'tafkheem', 'tarqeeq'] as const satisfies readonly CustomRuleId[]
export type DerivedRuleId = (typeof DERIVED_RULE_IDS)[number]

export const isDerivedRule = (rule: RuleId): rule is DerivedRuleId => (DERIVED_RULE_IDS as readonly RuleId[]).includes(rule)

const FATHA = '\u064E'
const DAMMA = '\u064F'
const KASRA = '\u0650'
const SHADDA = '\u0651'
const DAGGER_ALIF = '\u0670'
const MADDAH = '\u0653'
/** The small waw and ya, which write the madd of the pronoun ha's silah. */
const SMALL_WAW_YA = /^[\u06E5\u06E6]/
/** The vocative ya or the attention ha, written joined to the next word: at the start of the
 *  written word, or after a one-letter prefix, its alif small. */
const JOINED_PARTICLE = /^[يه]\u064E\u0670\u0653/
const PARTICLE_PREFIXES = ['و', 'ف', 'أ']
/** Tanween: the stacked signs and the mushaf's "open" ones (before letters that hide or merge it). */
export const TANWEEN = /[\u064B-\u064D\u0656\u0657\u065E]/
const TANWEEN_FATH = /[\u064B\u0657]/
/** Any mark that makes a letter pronounced as itself: a vowel, tanween, shadda or sukun. */
const VOWELLED = /[\u064B-\u0651\u0656\u0657\u065E\u06E1]/
/** Waqf signs (the sakt seen U+06DC is not one). */
export const WAQF_SIGN = /[\u06D6-\u06DB]/
/** A letter read as seen instead of sad, or both ways (2:245, 7:69, 52:37), and sakt. */
const SMALL_SEEN = /[\u06DC\u06E3]/
/** The "not pronounced" circles of the mushaf: the round one and the rectangular one. */
const SILENT_SIGN = /[\u0652\u06E0]/
/** A letter, or a tatweel carrying a hamza or a dagger alif. */
const LETTER = /(?!\u0640)\p{L}|\u0640[\u0654\u0655\u0670]/u

const NOON_RULES: readonly TajweedRuleId[] = ['ikhafa', 'idgham_ghunnah', 'idgham_wo_ghunnah', 'iqlab']
/** Letters the API marks as not pronounced on their own (when they carry no vowel). */
const SILENT_RULES: readonly TajweedRuleId[] = ['ham_wasl', 'slnt', 'laam_shamsiyah', 'idgham_wo_ghunnah']

export const HEAVY_LETTERS = ['خ', 'ص', 'ض', 'غ', 'ط', 'ق', 'ظ'] as const
const THROAT_LETTERS = ['ء', 'ه', 'ع', 'ح', 'غ', 'خ'] as const

interface Letter {
  text: string
  base: string
  word: number
  letter: number
  api?: TajweedRuleId
  /** In the next ayah's words (askedMarkup). */
  next: boolean
}

function lettersOf(markup: string): Letter[] {
  const { segments, nextStart = Infinity } = parseTajweed(markup)
  const apiAt = segments.flatMap((s) => Array.from({ length: s.text.length }, () => s.rule))
  const text = segments.map((s) => s.text).join('')
  const letters: Letter[] = []
  let offset = 0
  let word = 0
  for (const part of text.split(' ')) {
    if (part) {
      word++
      splitGraphemes(part).forEach(({ segment, index }, i) => {
        if (LETTER.test(segment)) letters.push({ text: segment, base: segment[0], word, letter: i + 1, api: apiAt[offset + index], next: offset >= nextStart })
      })
    }
    offset += part.length + 1
  }
  return letters
}

const isThroat = (l: Letter) => l.base === 'آ' || THROAT_LETTERS.some((t) => writesLetter(l.text, t))

const isNoonSakinah = (l: Letter) => l.base === 'ن' && l.text.includes(SUKUN) && !l.text.includes(SHADDA)

/** Whether the last letter said is a noon sakinah or tanween, whose rule the letter after it decides. */
function endsInNoon(letters: readonly Letter[]): boolean {
  let last = letters.length - 1
  // The silent alif after a double fatha.
  if (last > 0 && TANWEEN_FATH.test(letters[last - 1].text) && isSilentAlif(letters[last])) last--
  const at = letters[last]
  return !!at && (TANWEEN.test(at.text) || isNoonSakinah(at) || (at.base === 'ن' && !VOWELLED.test(at.text)))
}

const isSilentAlif = (l: Letter) => 'اى'.includes(l.base) && !VOWELLED.test(l.text)

/**
 * The markup a question about `rule` on the ayah is asked on. For izhar, an ayah ending in a noon
 * sakinah or tanween runs on into the next ayah (`lookup`; none after a surah's last), so that the
 * letter after it shows: its first words, up to the first that does not itself end in one.
 */
export function askedMarkup(
  rule: RuleId,
  verseKey: VerseKey,
  markup: string,
  lookup: (key: VerseKey) => string | undefined,
): string {
  if (rule !== 'izhar' || !endsInNoon(lettersOf(markup))) return markup
  const next = lookup(nextAyahKey(verseKey))
  if (!next) return markup
  let words = ''
  for (let count = 1; ; count++) {
    const more = leadingWords(next, count)
    if (more === words) break
    words = more
    const letters = lettersOf(words)
    if (letters.length > 0 && !endsInNoon(letters)) break
  }
  return markup + words
}

/** Whether `markup` is an ayah whose askedMarkup for izhar needs the next one. */
export const runsOn = (markup: string): boolean => endsInNoon(lettersOf(markup))

/**
 * Noon sakinah and tanween before a throat letter: the noon or tanween letter of each place (not
 * the throat letter that causes it). None when the only places are in the next ayah's words.
 */
function izhar(letters: readonly Letter[]): Letter[] | undefined {
  const found: Letter[] = []
  for (let i = 0; i < letters.length; i++) {
    const at = letters[i]
    const tanween = TANWEEN.test(at.text)
    // A noon with no mark at all is merged, hidden or a letter name: only the API's tag says which.
    if (at.base === 'ن' && !VOWELLED.test(at.text) && !(at.api && NOON_RULES.includes(at.api))) return undefined
    if (!tanween && !isNoonSakinah(at)) continue
    let j = i + 1
    // The silent alif after a double fatha.
    if (TANWEEN_FATH.test(at.text) && letters[j] && isSilentAlif(letters[j])) j++
    const next = letters[j]
    if (!next) continue
    const merged = [at, next].some((l) => l.api && NOON_RULES.includes(l.api))
    if (!isThroat(next)) {
      // e.g. the clear noon before a waw or ya inside one word: not izhar halqi, but clear.
      // Into the next ayah no merge is tagged, and before a hamzat al-wasl there is no sakinah.
      if (!merged && next.next === at.next) return undefined
      continue
    }
    // With a stop sign between them it is izhar only when reading on.
    if (merged || letters.slice(i, j).some((l) => WAQF_SIGN.test(l.text))) return undefined
    found.push(at)
  }
  return found.every((l) => l.next) ? [] : found
}

/** Meem sakinah before any letter but ba and meem: the meem. */
function izharShafawi(letters: readonly Letter[]): Letter[] | undefined {
  const found: Letter[] = []
  for (let i = 0; i < letters.length - 1; i++) {
    const at = letters[i]
    if (at.base !== 'م' || !at.text.includes(SUKUN) || at.text.includes(SHADDA)) continue
    if (!'بم'.includes(letters[i + 1].base)) found.push(at)
    else if (at.api !== 'ikhafa_shafawi' && at.api !== 'idgham_shafawi') return undefined
  }
  return found
}

/** Whether `letters[i]` is the doubled lam of the name of Allah (alone, or in "Allahumma"). */
function isLamOfAllah(letters: readonly Letter[], i: number): boolean {
  const [before, lam, ha, after] = [letters[i - 1], letters[i], letters[i + 1], letters[i + 2]]
  return (
    lam?.base === 'ل' &&
    lam.text.includes(SHADDA) &&
    before?.base === 'ل' &&
    before.word === lam.word &&
    ha?.base === 'ه' &&
    ha.word === lam.word &&
    (after?.word !== lam.word || (after.base === 'م' && after.text.includes(SHADDA)))
  )
}

/** Heavy after a fatha or damma (or starting on it), light after a kasra or tanween. */
function allahWeight(letters: readonly Letter[], i: number): Weight | undefined {
  for (let k = i - 2; k >= 0; k--) {
    const { text } = letters[k]
    if (WAQF_SIGN.test(text) || text.includes(SUKUN)) return undefined
    if (TANWEEN.test(text) || text.includes(KASRA)) return 'tarqeeq'
    if (text.includes(FATHA) || text.includes(DAMMA) || text.includes(DAGGER_ALIF)) return 'tafkheem'
  }
  return 'tafkheem'
}

type Weight = 'tafkheem' | 'tarqeeq'
/** A letter with no sound of its own, so neither heavy nor light. */
const SILENT = 'silent'

/** Heavy, light or silent for one letter, or undefined when it cannot be told for certain. */
function weightOf(letters: readonly Letter[], i: number, previous: Weight | undefined): Weight | typeof SILENT | undefined {
  const { text, base, api } = letters[i]
  const vowelled = VOWELLED.test(text)
  if (base === 'ٱ') return i === 0 ? undefined : SILENT
  if (SMALL_SEEN.test(text)) return undefined
  if (writesLetter(text, 'ء') || base === 'آ') return 'tarqeeq'
  if (writesLetter(text, 'ر')) return undefined
  if (isLamOfAllah(letters, i)) return allahWeight(letters, i)
  if (isLamOfAllah(letters, i + 1) && !vowelled) return SILENT
  if (!vowelled) {
    if (api && SILENT_RULES.includes(api)) return SILENT
    if (SILENT_SIGN.test(text)) return SILENT
    // A madd letter (alif, waw, ya, or their small forms) takes the weight of the letter before it.
    if ('اىوي\u0640\u06E5\u06E6'.includes(base) && (!api || api.startsWith('madda'))) {
      // After a double fatha the alif is only said when stopping at the end of the verse.
      if (TANWEEN_FATH.test(letters[i - 1]?.text ?? '') && i < letters.length - 1) return SILENT
      return previous === 'tarqeeq' ? 'tarqeeq' : undefined
    }
    // A hidden noon or meem takes the weight of the letter after it: only the light case is kept.
    if ((api === 'ikhafa' || api === 'ikhafa_shafawi') && 'نم'.includes(base)) {
      const next = letters[i + 1]
      return next && !HEAVY_LETTERS.some((h) => writesLetter(next.text, h)) && next.base !== 'ر' ? 'tarqeeq' : undefined
    }
    return undefined
  }
  if (HEAVY_LETTERS.some((h) => writesLetter(text, h))) return 'tafkheem'
  return base === 'ا' ? undefined : 'tarqeeq'
}

function byWeight(letters: readonly Letter[], rule: Weight): Letter[] | undefined {
  const found: Letter[] = []
  let previous: Weight | undefined
  for (let i = 0; i < letters.length; i++) {
    const weight = weightOf(letters, i, previous)
    if (weight === undefined) return undefined
    if (weight === SILENT) continue
    previous = weight
    if (weight === rule) found.push(letters[i])
  }
  return found
}

/**
 * Which madd the `madda_obligatory` span on the letters `run` (tapIndexes) is, read from where the
 * hamza after it falls: in the same word muttasil (but munfasil after a joined vocative or
 * attention particle), starting the next word munfasil, or silah kubra when the madd letter is the
 * small waw or ya of a pronoun ha. Undefined when the text shows none of these. Not teacher-checked.
 */
export function maddKind(letters: readonly LetterGrapheme[], run: readonly number[]): MaddKind | undefined {
  const at = letters.findIndex((l) => l.tapIndex !== undefined && run.includes(l.tapIndex) && l.text.includes(MADDAH))
  if (at === -1) return undefined
  const start = letters.slice(0, at).findLastIndex((l) => l.isSpace) + 1
  const before = letters.slice(start, at).filter((l) => LETTER.test(l.text))
  const madd = letters[at].text
  let nextWord = false
  for (const { text, isSpace } of letters.slice(at + 1)) {
    if (isSpace) nextWord = true
    // A sign standing alone, or a silent alif (after the waw of a plural).
    if (isSpace || !LETTER.test(text) || (/^[اى]/.test(text) && !VOWELLED.test(text) && !writesLetter(text, 'ء'))) continue
    if (!writesLetter(text, 'ء') && !text.startsWith('آ')) return undefined
    if (nextWord) return SMALL_WAW_YA.test(madd) && before.at(-1)?.text.startsWith('ه') ? 'silah_kubra' : 'madd_munfasil'
    const particle = JOINED_PARTICLE.test(madd) && before.every((l) => PARTICLE_PREFIXES.includes(l.text[0]))
    return particle ? 'madd_munfasil' : 'madd_muttasil'
  }
  return undefined
}

/**
 * Whether the API tagged every letter of the verse that the spelling shows to have `rule`, as a
 * "tap the letters" answer needs. It leaves untagged: natural madds written with a full letter, a
 * doubled noon or meem that another rule merged into, the hamzat al-wasl that starts a verse, and
 * now and then a silent alif or a maddah sign.
 */
export function taggedEvery(markup: string, rule: RuleId): boolean {
  if (rule === 'madda_normal') return false
  const shows: Partial<Record<RuleId, (l: Letter) => boolean>> = {
    ghunnah: (l) => 'نم'.includes(l.base) && l.text.includes(SHADDA) && l.api !== rule,
    ham_wasl: (l) => l.base === 'ٱ' && l.api !== rule,
    slnt: (l) => l.text.includes('\u0652') && l.api !== rule,
    madda_obligatory: (l) => l.text.includes('\u0653') && !l.api?.startsWith('madda'),
  }
  const missed = shows[rule]
  return !missed || !lettersOf(markup).some(missed)
}

const FIND: Record<DerivedRuleId, (letters: readonly Letter[]) => Letter[] | undefined> = {
  izhar,
  izhar_shafawi: izharShafawi,
  waqf_sign: (letters) => letters.filter((l) => WAQF_SIGN.test(l.text)),
  tafkheem: (letters) => byWeight(letters, 'tafkheem'),
  tarqeeq: (letters) => byWeight(letters, 'tarqeeq'),
}

/**
 * The marks of every letter of the verse that has `rule`, or undefined when the verse has none or
 * holds a letter the rule cannot be decided for. They override the API's tags: a sakin qaf is
 * heavy as well as qalqalah.
 */
export function derivedMarks(markup: string, rule: DerivedRuleId): Mark[] | undefined {
  const found = FIND[rule](lettersOf(markup))
  return found && found.length > 0
    ? found.map(({ word, letter }) => ({ word, letter, rule, override: true }))
    : undefined
}
