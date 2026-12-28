import { describe, expect, it } from 'vitest'
import { parseTajweed } from '../tajweed/parse'
import pool from './quiz-pool.json'
import words from './quran-words.json'
import quran from './quran.json'

/**
 * Signs the API's tajweed text writes where the mushaf writes others, so none may reach the app:
 * alif with a wavy hamza (U+0672, for the small alif), dotless ba (U+066E, for a ya), the
 * zero-width non-joiner, and U+06DF for the circle of a silent letter.
 */
const NOT_THE_MUSHAF = /[\u0672\u066E\u200C\u06DF]/

const VERSES = Object.entries({ ...quran.verses, ...pool.verses } as Record<string, string>)
const WORDS = Object.entries(words.words).map(([key, word]) => [key, word.text] as const)

/** A verse's ayah number as printed, read back as a number. */
const printed = (digits = '') => Number([...digits].map((d) => d.codePointAt(0)! - 0x660).join(''))

describe('committed Quran text is the mushaf text', () => {
  it('writes nothing the mushaf does not, in any verse or word', () => {
    expect(VERSES.length + WORDS.length).toBeGreaterThan(0)
    expect([...VERSES, ...WORDS].filter(([, text]) => NOT_THE_MUSHAF.test(text)).map(([key]) => key)).toEqual([])
  })

  it('holds each ayah number once, apart from the text', () => {
    const wrong = VERSES.filter(([key, markup]) => {
      const { segments, ayahNumber } = parseTajweed(markup)
      return /[\u0660-\u0669\u00A0]/.test(segments.map((s) => s.text).join('')) || printed(ayahNumber) !== Number(key.split(':')[1])
    })
    expect(wrong.map(([key]) => key)).toEqual([])
  })
})
