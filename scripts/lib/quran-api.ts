/**
 * The one place scripts call the Quran Foundation API: the mushaf text with tajweed markup (Hafs),
 * shared by fetch-quran (lesson examples) and build-quiz-pool (the whole Quran), and the words
 * clips play (their text and a recitation's per-word timings) and the surah names, for fetch-quran.
 *
 * Every response is checked at runtime before it becomes domain data: a missing or empty field, a
 * verse key other than the one requested, a duplicate or missing chapter or a non-finite timing
 * throws with the URL (or verse key) and the offending value, so a changed API fails the fetch
 * instead of writing an incomplete dataset.
 */
import type { AyahTiming, QuranWord } from '../../src/data/quran.ts'
import type { VerseKey, WordKey } from '../../src/lessons/types.ts'
import { compareVerseKeys, splitWordKey } from '../../src/data/quran.ts'
import { fetchJson, writeJsonFiles, type StagingFs } from './fetch.ts'
import { toMushafMarkup } from './mushaf.ts'

export const TAJWEED_API = 'https://api.quran.com/api/v4/quran/verses/uthmani_tajweed'
/** The King Fahd Complex's mushaf text, which the app shows (with the rules of TAJWEED_API). */
export const MUSHAF_API = 'https://api.quran.com/api/v4/quran/verses/qpc_hafs'

/** Verses in the whole Quran (Hafs numbering), which a full fetch must return exactly. */
export const VERSE_COUNT = 6236
/** Surahs in the Quran, which the chapters endpoint must return exactly (ids 1–114). */
export const SURAH_COUNT = 114

/** Attribution stored alongside every generated JSON file. */
export const tajweedSource = () => ({
  name:
    'Quran Foundation API (quran.com) — text_qpc_hafs (King Fahd Complex mushaf text) with the tajweed ' +
    'rules of text_uthmani_tajweed, riwayat Hafs',
  url: MUSHAF_API,
  fetchedAt: new Date().toISOString().slice(0, 10),
})

// --- runtime checks -------------------------------------------------------------------------

/** A short, printable form of an offending value for error messages. */
const show = (value: unknown): string => {
  const text = JSON.stringify(value) ?? String(value)
  return text.length > 80 ? `${text.slice(0, 77)}...` : text
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function record(value: unknown, what: string): Record<string, unknown> {
  if (!isRecord(value)) throw new Error(`${what} is not an object: ${show(value)}`)
  return value
}

function array(value: unknown, what: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`${what} is not an array: ${show(value)}`)
  return value
}

function text(value: unknown, what: string): string {
  if (typeof value !== 'string' || value.trim() === '') throw new Error(`${what} is not a nonempty string: ${show(value)}`)
  return value
}

const VERSE_KEY = /^[1-9]\d*:[1-9]\d*$/

function checkVerseKey(value: unknown, what: string): string {
  if (typeof value !== 'string' || !VERSE_KEY.test(value)) throw new Error(`${what} is not a verse key: ${show(value)}`)
  return value
}

// --- verses ---------------------------------------------------------------------------------

/**
 * Verse key → `field` from one `/quran/verses/…` response. With `verseKey`, the response must
 * hold exactly that verse; without, all VERSE_COUNT verses, each key once. Every verse needs a
 * nonempty string.
 */
export function parseVerseTexts(body: unknown, field: 'text_uthmani_tajweed' | 'text_qpc_hafs', verseKey?: string): Record<string, string> {
  const verses = array(record(body, 'response').verses, 'verses')
  const result: Record<string, string> = {}
  verses.forEach((v, i) => {
    const verse = record(v, `verses[${i}]`)
    const key = checkVerseKey(verse.verse_key, `verses[${i}].verse_key`)
    if (key in result) throw new Error(`verse ${key} appears twice`)
    result[key] = text(verse[field], `verse ${key} ${field}`)
  })
  const keys = Object.keys(result)
  if (verseKey !== undefined) {
    if (keys.length !== 1 || keys[0] !== verseKey) {
      throw new Error(`${verseKey}: expected only that verse, got ${show(keys)}`)
    }
  } else if (keys.length !== VERSE_COUNT) {
    throw new Error(`expected ${VERSE_COUNT} verses, got ${keys.length}`)
  }
  return result
}

/**
 * Verse key → the mushaf text in `text_uthmani_tajweed`'s markup (toMushafMarkup). With
 * `verseKey`, just that verse (throws if the API returns anything else); without, all 6,236
 * verses in one call per text.
 */
export async function fetchTajweedVerses(verseKey?: string): Promise<Record<string, string>> {
  const query = verseKey ? `?verse_key=${verseKey}` : ''
  const tajweed = await fetchJson(TAJWEED_API + query, (body) => parseVerseTexts(body, 'text_uthmani_tajweed', verseKey))
  const mushaf = await fetchJson(MUSHAF_API + query, (body) => parseVerseTexts(body, 'text_qpc_hafs', verseKey))
  return Object.fromEntries(Object.entries(tajweed).map(([key, markup]) => [key, toMushafMarkup(markup, mushaf[key], key)]))
}

// --- words and their timings ----------------------------------------------------------------

/** One verse with its words and one recitation's ayah audio (`/verses/by_key/…?audio=<id>`). */
export const VERSE_BY_KEY_API = 'https://api.quran.com/api/v4/verses/by_key'

const verseWordsUrl = (verseKey: string, recitationId: number) =>
  `${VERSE_BY_KEY_API}/${verseKey}?words=true&word_fields=text_qpc_hafs&audio=${recitationId}`

/** Attribution for src/data/quran-words.json. */
export const wordsSource = (recitationId: number) => ({
  name:
    'Quran Foundation API (quran.com) — word text_qpc_hafs (King Fahd Complex mushaf text), riwayat Hafs; audio: recitation ' +
    `${recitationId} (Mahmoud Khalil al-Husary, murattal), per-ayah files with per-word timing segments`,
  url: verseWordsUrl('{verse_key}', recitationId),
  recitationId,
  fetchedAt: new Date().toISOString().slice(0, 10),
})

/** The `/verses/by_key` response fields parseVerseWords reads (it checks them at runtime). */
export interface VerseWordsResponse {
  verse: {
    verse_key: string
    /** Every word of the ayah, then its end marker (`char_type_name: 'end'`). */
    words: { position: number; char_type_name: string; text_qpc_hafs: string }[]
    /**
     * The ayah's audio file (protocol-relative, e.g. `//mirrors.quranicaudio.com/…/001001.mp3`)
     * and one segment per word: `[index, position, startMs, endMs]`, `index` = `position - 1`.
     */
    audio?: { url: string; segments: number[][] }
  }
}

const isTiming = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0

/**
 * Word position (1-based) → its text and audio span, from one `/verses/by_key` response for
 * `expectedKey`. Throws unless the response is for that verse, its words have increasing
 * positive positions and nonempty text, and every word has exactly one segment of finite,
 * nonnegative times, the segments running in order without overlapping, so a changed API format
 * fails the fetch instead of cutting the wrong word.
 */
export function parseVerseWords(body: unknown, expectedKey: string): Record<number, QuranWord> {
  const verse = record(record(body, `${expectedKey}: response`).verse, `${expectedKey}: verse`)
  const key = checkVerseKey(verse.verse_key, `${expectedKey}: verse_key`)
  if (key !== expectedKey) throw new Error(`${expectedKey}: response is for verse ${key}`)
  if (verse.audio === undefined || verse.audio === null) throw new Error(`${key}: no audio in API response`)
  const audio = record(verse.audio, `${key}: audio`)
  const audioUrl = text(audio.url, `${key}: audio url`)
  const url = audioUrl.startsWith('//') ? `https:${audioUrl}` : audioUrl
  if (!url.startsWith('https://')) throw new Error(`${key}: unexpected audio url ${audioUrl}`)

  const spoken: { position: number; text: string }[] = []
  array(verse.words, `${key}: words`).forEach((w, i) => {
    const word = record(w, `${key}: words[${i}]`)
    if (text(word.char_type_name, `${key}: words[${i}].char_type_name`) !== 'word') return
    const position = word.position
    const previous = spoken.at(-1)?.position ?? 0
    if (typeof position !== 'number' || !Number.isInteger(position) || position <= previous) {
      throw new Error(`${key}: words[${i}] has position ${show(position)} after ${previous}`)
    }
    spoken.push({ position, text: text(word.text_qpc_hafs, `${key}: word ${position} text_qpc_hafs`) })
  })
  if (spoken.length === 0) throw new Error(`${key}: no words in API response`)

  const segments = array(audio.segments, `${key}: audio segments`)
  if (segments.length !== spoken.length) {
    throw new Error(`${key}: ${segments.length} audio segments for ${spoken.length} words`)
  }
  const spans = new Map<number, { start: number; end: number }>()
  let previousEnd = 0
  for (const segment of segments) {
    if (!Array.isArray(segment) || segment.length !== 4 || !segment.every(isTiming)) {
      throw new Error(`${key}: malformed segment ${show(segment)}`)
    }
    const [index, position, start, end] = segment
    if (position !== index + 1 || !(start >= previousEnd && end > start)) {
      throw new Error(`${key}: malformed or out-of-order segment ${show(segment)}`)
    }
    spans.set(position, { start, end })
    previousEnd = end
  }

  const result: Record<number, QuranWord> = {}
  for (const word of spoken) {
    const span = spans.get(word.position)
    if (!span) throw new Error(`${key}: no audio segment for word ${word.position}`)
    result[word.position] = { text: word.text, audio: { url, ...span } }
  }
  return result
}

/** Word position → text and audio span for every word of `verseKey`, in `recitationId`'s recitation. */
export async function fetchVerseWords(verseKey: string, recitationId: number): Promise<Record<number, QuranWord>> {
  return fetchJson(verseWordsUrl(verseKey, recitationId), (body) => parseVerseWords(body, verseKey))
}

/** One ayah's audio file and each word's span in ms (AyahTiming, src/data/quran.ts), from its words. Throws unless the words are positions 1…n in one file. */
export function ayahTiming(words: Record<number, QuranWord>): AyahTiming {
  const positions = Object.keys(words).map(Number).sort((a, b) => a - b)
  if (positions.length === 0) throw new Error('an ayah with no words')
  positions.forEach((position, i) => {
    if (position !== i + 1) throw new Error(`ayah words are not positions 1…${positions.length}: found ${position} at ${i + 1}`)
  })
  const url = words[1].audio.url
  const spans = positions.map((position): number[] => {
    const { audio } = words[position]
    if (audio.url !== url) throw new Error(`word ${position} is in ${audio.url}, not ${url}`)
    return [audio.start, audio.end]
  })
  return { url, spans }
}

// --- surah names ----------------------------------------------------------------------------

/** Every surah's name, in Arabic and in the API's English transliteration (`name_simple`). */
export const CHAPTERS_API = 'https://api.quran.com/api/v4/chapters?language=en'

/** Attribution for src/data/surahs.json. */
export const chaptersSource = () => ({
  name: 'Quran Foundation API (quran.com) — chapters: name_arabic and name_simple',
  url: CHAPTERS_API,
  fetchedAt: new Date().toISOString().slice(0, 10),
})

/**
 * Surah number → its name in both languages, from one `/chapters` response: exactly the ids
 * 1–114, each once, each with a nonempty name_arabic and name_simple.
 */
export function parseSurahNames(body: unknown): Record<number, { ar: string; en: string }> {
  const chapters = array(record(body, 'response').chapters, 'chapters')
  if (chapters.length !== SURAH_COUNT) throw new Error(`${chapters.length} chapters, expected ${SURAH_COUNT}`)
  const names: Record<number, { ar: string; en: string }> = {}
  chapters.forEach((c, i) => {
    const chapter = record(c, `chapters[${i}]`)
    const id = chapter.id
    if (typeof id !== 'number' || !Number.isInteger(id) || id < 1 || id > SURAH_COUNT) {
      throw new Error(`chapters[${i}].id is not a surah number 1–${SURAH_COUNT}: ${show(id)}`)
    }
    if (id in names) throw new Error(`chapter ${id} appears twice`)
    names[id] = {
      ar: text(chapter.name_arabic, `chapter ${id} name_arabic`),
      en: text(chapter.name_simple, `chapter ${id} name_simple`),
    }
  })
  return names
}

/** Surah number → its number of ayat, from the same `/chapters` response as parseSurahNames. */
export function parseAyahCounts(body: unknown): Record<number, number> {
  const chapters = array(record(body, 'response').chapters, 'chapters')
  return Object.fromEntries(
    chapters.map((c, i) => {
      const { id, verses_count: count } = record(c, `chapters[${i}]`)
      if (typeof count !== 'number' || !Number.isInteger(count) || count < 1) {
        throw new Error(`chapter ${show(id)} verses_count is not a positive whole number: ${show(count)}`)
      }
      return [id as number, count]
    }),
  )
}

/** Every surah's name (both languages) and number of ayat, for all 114 (throws on anything else). */
export async function fetchSurahs(): Promise<{ names: Record<number, { ar: string; en: string }>; ayahCounts: Record<number, number> }> {
  return fetchJson(CHAPTERS_API, (body) => ({ names: parseSurahNames(body), ayahCounts: parseAyahCounts(body) }))
}

// --- the whole refresh ----------------------------------------------------------------------

/** Where fetch-quran writes its three datasets. */
export interface QuranOutputs {
  quran: URL
  words: URL
  surahs: URL
}

/**
 * fetch-quran's refresh: downloads and checks the markup of `verseKeys`, the text and timings of
 * the words `wordKeys` names (given the downloaded markup, so excerpts can be read from it) in `recitationId`'s recitation and the 114 surah names, and only then replaces the
 * three files as one set (writeJsonFiles), so a failed request or write leaves all of them as
 * they were. Returns the counts written.
 */
export async function refreshQuranData(options: {
  verseKeys: readonly string[]
  /** The words to fetch, from the markup of the verses just downloaded (verse key → markup). */
  wordKeys: (verses: Readonly<Record<string, string>>) => readonly WordKey[]
  /** The verses whose every word's timing is stored, for the full-ayah view (`ayahs`). */
  ayahKeys?: readonly string[]
  /** Further verses, named from those just downloaded (the next ayah a question runs on into); a
   *  key past its surah's last ayah is skipped. */
  moreVerseKeys?: (verses: Readonly<Record<string, string>>) => readonly string[]
  recitationId: number
  outputs: QuranOutputs
  fs?: StagingFs
}): Promise<{ verses: number; words: number; ayahs: number; surahs: number }> {
  const { recitationId, outputs } = options
  const verseKeys = [...new Set(options.verseKeys)].sort(compareVerseKeys)
  const verses: Record<string, string> = {}
  for (const key of verseKeys) verses[key] = (await fetchTajweedVerses(key))[key]
  const wordKeys = [...new Set(options.wordKeys(verses))].sort(compareVerseKeys)
  const ayahKeys = [...new Set(options.ayahKeys ?? [])].sort(compareVerseKeys)

  const verseWords = new Map<VerseKey, Record<number, QuranWord>>()
  const wordsOf = async (verseKey: VerseKey) => {
    if (!verseWords.has(verseKey)) verseWords.set(verseKey, await fetchVerseWords(verseKey, recitationId))
    return verseWords.get(verseKey)!
  }
  const words: Record<string, QuranWord> = {}
  for (const key of wordKeys) {
    const { verseKey, position } = splitWordKey(key)
    const word = (await wordsOf(verseKey))[position]
    if (!word) throw new Error(`${key}: ${verseKey} has no word ${position}`)
    words[key] = word
  }
  const ayahs: Record<string, AyahTiming> = {}
  for (const verseKey of ayahKeys) {
    ayahs[verseKey] = ayahTiming(await wordsOf(verseKey as VerseKey))
  }

  const { names, ayahCounts } = await fetchSurahs()
  const inSurah = (key: string) => {
    const [surah, ayah] = key.split(':').map(Number)
    return ayah <= ayahCounts[surah]
  }
  const more = [...new Set(options.moreVerseKeys?.(verses))].filter((key) => !(key in verses) && inSurah(key))
  for (const key of more) verses[key] = (await fetchTajweedVerses(key))[key]

  await writeJsonFiles(
    [
      {
        url: outputs.quran,
        data: { source: tajweedSource(), verses: Object.fromEntries(Object.entries(verses).sort(([a], [b]) => compareVerseKeys(a, b))) },
      },
      { url: outputs.words, data: { source: wordsSource(recitationId), words, ayahs } },
      { url: outputs.surahs, data: { source: chaptersSource(), names } },
    ],
    options.fs,
  )
  return { verses: Object.keys(verses).length, words: wordKeys.length, ayahs: ayahKeys.length, surahs: Object.keys(names).length }
}
