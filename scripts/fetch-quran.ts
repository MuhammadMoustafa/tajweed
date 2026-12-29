/**
 * Downloads the mushaf text (Hafs) with tajweed markup for every verse referenced by a lesson, or
 * holding a fetched word, and writes it to src/data/quran.json; and, for every Quran word a clip
 * or the letters page plays (src/animations/words.ts), its text and where the reciter (WORD_RECITATION) says it in the ayah's
 * audio, written to src/data/quran-words.json; and every surah's name (Arabic and English), written
 * to src/data/surahs.json. The JSON is committed so the app builds and runs offline. All three are
 * downloaded and checked first, then replaced together: a failure leaves every file as it was.
 *
 * Run after adding or changing lesson examples or clip words:  npm run fetch-quran
 */
import { FETCHED_WORDS } from '../src/animations/words.ts'
import { nextAyahKey, splitWordKey, WORD_RECITATION } from '../src/data/quran.ts'
import { allExamples, excerptWordKeys, LESSONS } from '../src/lessons/index.ts'
import { runsOn } from '../src/tajweed/derived.ts'
import { refreshQuranData } from './lib/quran-api.ts'

// The lesson examples' verses, plus each fetched word's own verse (words.test.ts checks every word
// against its verse's text). Everything is downloaded and checked before any file is replaced.
const counts = await refreshQuranData({
  verseKeys: [...LESSONS.flatMap((l) => allExamples(l).map((e) => e.verseKey)), ...FETCHED_WORDS.map((k) => splitWordKey(k).verseKey)],
  // The clips' and letters' words, and the words each lesson excerpt shows (read from the markup just fetched).
  wordKeys: (verses) => [...FETCHED_WORDS, ...excerptWordKeys((key) => verses[key])],
  // Every word of every lesson example's ayah, so the full ayah can be followed word by word (`ayahs`).
  ayahKeys: LESSONS.flatMap((l) => allExamples(l).map((e) => e.verseKey)),
  // An izhar question on an ayah ending in a noon sakinah or tanween runs on into the next one.
  moreVerseKeys: (verses) =>
    LESSONS.filter((l) => l.focusRules.includes('izhar'))
      .flatMap((l) => [...allExamples(l).map((e) => e.verseKey), ...(l.quiz ?? []).flatMap((q) => (q.kind === 'tap' ? [q.verseKey] : []))])
      .filter((key) => runsOn(verses[key]))
      .map(nextAyahKey),
  recitationId: WORD_RECITATION.id,
  outputs: {
    quran: new URL('../src/data/quran.json', import.meta.url),
    words: new URL('../src/data/quran-words.json', import.meta.url),
    surahs: new URL('../src/data/surahs.json', import.meta.url),
  },
})
console.log(`Wrote ${counts.verses} verses to src/data/quran.json`)
console.log(`Wrote ${counts.words} words and ${counts.ayahs} ayahs' timings to src/data/quran-words.json`)
console.log(`Wrote the ${counts.surahs} surah names to src/data/surahs.json`)
