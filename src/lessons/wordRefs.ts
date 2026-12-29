import { getVerseMarkup } from '../data/quran'
import { verseWordTexts } from './quiz'
import type { VerseKey } from './types'

/**
 * A word a lesson string names: `{w5}` (the API's word position) or `{last}`, of the ayah the string
 * is about (an example's note), or with its own ayah, `{w3@1:7}`. The word is never typed.
 */
const WORD_REF = /\{(w\d+|last)(?:@(\d+:\d+))?\}/g

export type WordRefPart = { text: string } | { word: string }

/** Splits `text` into plain text and the words it names, read from the verse markup. */
export function wordRefParts(text: string, verseKey?: VerseKey): WordRefPart[] {
  // split() with two groups gives: text, then (position, verse key, text) per reference.
  const pieces: (string | undefined)[] = text.split(WORD_REF)
  const parts: WordRefPart[] = []
  for (let i = 0; i < pieces.length; i += 3) {
    const plain = pieces[i]
    if (plain) parts.push({ text: plain })
    const position = pieces[i + 1]
    if (position === undefined) continue
    const key = (pieces[i + 2] as VerseKey | undefined) ?? verseKey
    const markup = key && getVerseMarkup(key)
    const words = markup ? verseWordTexts(markup) : []
    const word = words[position === 'last' ? words.length - 1 : Number(position.slice(1)) - 1]
    if (word === undefined) throw new Error(`no word {${position}} in ayah ${key ?? '(none given)'}: ${text}`)
    parts.push({ word })
  }
  return parts
}
