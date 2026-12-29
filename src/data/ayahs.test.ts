import { describe, expect, it } from 'vitest'
import { allExamples, LESSONS } from '../lessons'
import { verseWordTexts } from '../lessons/quiz'
import { getAyahTiming, getVerseMarkup, wordAt } from './quran'

const EXAMPLE_VERSES = [...new Set(LESSONS.flatMap((lesson) => allExamples(lesson).map((e) => e.verseKey)))]

describe('lesson example ayat: word timings (quran-words.json ayahs)', () => {
  it.each(EXAMPLE_VERSES)('%s has a timing for every word, in order, in the file named for it', (key) => {
    const timing = getAyahTiming(key)
    expect(timing, `${key}: run npm run fetch-quran`).toBeDefined()
    expect(timing!.spans).toHaveLength(verseWordTexts(getVerseMarkup(key)!).length)
    timing!.spans.forEach(([start, end], i) => {
      expect(end, `${key} word ${i + 1}`).toBeGreaterThan(start)
      if (i > 0) expect(start, `${key} word ${i + 1} starts after word ${i}`).toBeGreaterThanOrEqual(timing!.spans[i - 1][1])
    })
    const [surah, ayah] = key.split(':').map((n) => n.padStart(3, '0'))
    expect(timing!.url).toMatch(/^https:\/\/mirrors\.quranicaudio\.com\/everyayah\/Husary_64kbps\//)
    expect(timing!.url.endsWith(`/${surah}${ayah}.mp3`)).toBe(true)
  })
})

describe('wordAt (the word recited at a time)', () => {
  const spans = [
    [0, 100],
    [120, 200],
  ]
  it('is the 1-based word whose span holds the time, none in a pause or after the last word', () => {
    expect(wordAt(spans, 0)).toBe(1)
    expect(wordAt(spans, 99)).toBe(1)
    expect(wordAt(spans, 100)).toBeUndefined()
    expect(wordAt(spans, 150)).toBe(2)
    expect(wordAt(spans, 200)).toBeUndefined()
  })
})
