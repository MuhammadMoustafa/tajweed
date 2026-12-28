import { describe, expect, it } from 'vitest'
import { toMushafMarkup } from './mushaf.ts'

// Made-up letter sequences, never Quran text: each shows one way the two texts differ.
const tag = (rule: string, text: string) => `<tajweed class=${rule}>${text}</tajweed>`
const end = '<span class=end>\u0661</span>'
/** A tajweed markup and a mushaf text of one made-up ayah, numbered 1. */
const move = (tajweed: string, mushaf: string) => toMushafMarkup(`${tajweed} ${end}`, `${mushaf}\u00A0\u0661`, '1:1')

const ALIF = '\u0627'
const BA = '\u0628'
const DAL = '\u062F'
const MEEM = '\u0645'
const FATHA = '\u064E'
const SMALL_ALIF = '\u0670'
const TATWEEL = '\u0640'

describe('toMushafMarkup', () => {
  it('puts each tag on the mushaf characters, whatever sign the mushaf writes for it', () => {
    // The mushaf's sukun (head of kha) and its "open" dammatan, where the API writes others.
    expect(move(`${BA}\u0652 ${tag('qalaqah', `${DAL}\u0652`)}\u064C`, `${BA}\u06E1 ${DAL}\u06E1\u065E`)).toBe(
      `${BA}\u06E1 ${tag('qalaqah', `${DAL}\u06E1`)}\u065E ${end}`,
    )
  })

  it('keeps a small alif rule on the mark the mushaf writes on the letter before', () => {
    const api = `${MEEM}${FATHA}${tag('madda_normal', `${TATWEEL}${SMALL_ALIF}`)}${DAL}`
    const alsoApi = `${MEEM}${tag('madda_normal', `${FATHA}\u0672`)}${DAL}`
    const mushaf = `${MEEM}${FATHA}${SMALL_ALIF}${DAL}`
    expect(move(api, mushaf)).toBe(`${MEEM}${FATHA}${tag('madda_normal', SMALL_ALIF)}${DAL} ${end}`)
    expect(move(alsoApi, mushaf)).toBe(`${MEEM}${tag('madda_normal', `${FATHA}${SMALL_ALIF}`)}${DAL} ${end}`)
  })

  it('matches a tanween fatha the mushaf writes before its alif', () => {
    expect(move(`${tag('ikhafa', `${DAL}${ALIF}\u064B`)} ${BA}`, `${DAL}\u0657${ALIF} ${BA}`)).toBe(
      `${tag('ikhafa', `${DAL}\u0657${ALIF}`)} ${BA} ${end}`,
    )
    // Before ba it is a fatha and a small meem.
    expect(move(`${DAL}${tag('iqlab', `${ALIF}${FATHA}\u06E2 ${BA}`)}`, `${DAL}${FATHA}\u06E2${ALIF} ${BA}`)).toBe(
      `${DAL}${tag('iqlab', `${FATHA}\u06E2${ALIF} ${BA}`)} ${end}`,
    )
  })

  it('takes no rule from a tag that runs on over a stop sign only', () => {
    const api = `${tag('madda_obligatory', `${ALIF}\u0653${tag('slnt', ALIF)}\u200C\u06D6`)} ${BA}`
    expect(move(api, `${ALIF}\u0653${ALIF} ${BA}`)).toBe(
      `${tag('madda_obligatory', `${ALIF}\u0653`)}${tag('slnt', ALIF)} ${BA} ${end}`,
    )
  })

  it('throws, naming the ayah and rule, when a span cannot be kept', () => {
    expect(() => move(`${BA}${tag('qalaqah', DAL)}`, `${BA}${MEEM}`)).toThrow(/1:1: the qalaqah span has no character/)
  })

  it('throws when two spans of one rule would run together', () => {
    const api = `${tag('ghunnah', MEEM)}${DAL}${tag('ghunnah', MEEM)}`
    expect(() => move(api, `${MEEM}${MEEM}`)).toThrow(/1:1: rule spans/)
  })

  it('refuses text longer than any ayah before aligning it', () => {
    const long = '\u0645'.repeat(4001)
    expect(() => toMushafMarkup(`${long} <span class=end>\u0661</span>`, `${long}\u00A0\u0661`, '1:1')).toThrow(/1:1: longer than any ayah/)
  })

  it('throws when the mushaf text does not end with the same ayah number', () => {
    expect(() => toMushafMarkup(`${BA} ${end}`, BA, '1:1')).toThrow(/1:1: mushaf text does not end with its ayah number/)
    expect(() => toMushafMarkup(`${BA} ${end}`, `${BA}\u00A0\u0662`, '1:1')).toThrow(/1:1: ayah number/)
  })
})
