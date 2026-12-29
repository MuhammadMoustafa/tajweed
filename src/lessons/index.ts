import { foundations } from './foundations'
import { foundationsBasmala } from './foundations-basmala'
import { foundationsHarakat } from './foundations-harakat'
import { foundationsShaddahTanween } from './foundations-shaddah-tanween'
import { heavyLight } from './heavy-light'
import { ghunnahLesson } from './ghunnah'
import { ra } from './ra'
import { maddLazim } from './madd-lazim'
import { izhar } from './izhar'
import { idgham } from './idgham'
import { iqlab } from './iqlab'
import { ikhfa } from './ikhfa'
import { hamzatWasl } from './hamzat-wasl'
import { idghamLetters } from './idgham-letters'
import { makharij } from './makharij'
import { makharijHalq } from './makharij-halq'
import { makharijJawf } from './makharij-jawf'
import { makharijKhayshum } from './makharij-khayshum'
import { makharijLisan } from './makharij-lisan'
import { makharijShafatan } from './makharij-shafatan'
import { meemSakinah } from './meem-sakinah'
import { muttasilMunfasil } from './muttasil-munfasil'
import { naturalMadd } from './natural-madd'
import { maddWhenStopping } from './other-madd'
import { maddBadalSilah } from './badal-silah'
import { lamRules } from './lam-rules'
import { qalqalah } from './qalqalah'
import { waqf } from './waqf'
import { sifat } from './sifat'
import { practiceFatiha } from './practice-fatiha'
import { practiceIkhlasFalaq } from './practice-ikhlas-falaq'
import { practiceNas } from './practice-nas'
import { practiceAsrKawthar } from './practice-asr-kawthar'
import { tafkhimLevels } from './finer-tafkhim'
import { ghunnahLevels } from './finer-ghunnah'
import { idghamNaqis } from './finer-idgham'
import { saktat } from './saktat'
import { imalahTashilIshmam } from './imalah-tashil-ishmam'
import { sadSeen } from './sad-seen'
import { hafsTwoWays } from './hafs-two-ways'
import type { RuleId } from '../tajweed/rules'
import { exampleExcerpt } from './quiz'
import type { Lesson, LessonExample, VerseKey, WordKey } from './types'

/** Register new lessons here; they are shown in `order`. */
export const LESSONS: Lesson[] = [foundations, foundationsBasmala, foundationsHarakat, foundationsShaddahTanween, heavyLight, ghunnahLesson, ra, maddLazim, izhar, idgham, iqlab, ikhfa, hamzatWasl, idghamLetters, makharij, makharijHalq, makharijJawf, makharijKhayshum, makharijLisan, makharijShafatan, meemSakinah, muttasilMunfasil, naturalMadd, maddWhenStopping, maddBadalSilah, lamRules, qalqalah, waqf, sifat, practiceFatiha, practiceIkhlasFalaq, practiceNas, practiceAsrKawthar, tafkhimLevels, ghunnahLevels, idghamNaqis, saktat, imalahTashilIshmam, sadSeen, hafsTwoWays].sort(
  (a, b) => a.order - b.order,
)

export const findLesson = (id: string): Lesson | undefined => LESSONS.find((l) => l.id === id)

/** The lessons that teach which letters are heavy and which light, letter by letter. Other lessons
 *  with these focus rules (ra, the lam of Allah) teach a case the pool cannot pick verses for. */
export const WEIGHT_LESSONS: readonly string[] = ['heavy-light', 'tafkhim-levels']

/** The lesson to read about `rule`: the first of `lessons` teaching it, a heavy and light lesson
 *  before one that teaches only a case of heavy or light. Undefined if none of them teaches it. */
export function lessonTeaching(rule: RuleId, lessons: readonly Lesson[] = LESSONS): Lesson | undefined {
  const teaching = lessons.filter((l) => l.focusRules.includes(rule))
  return teaching.find((l) => WEIGHT_LESSONS.includes(l.id)) ?? teaching[0]
}

/** Every example of a lesson in page order: each section's, then the lesson's own. */
export const allExamples = (lesson: Pick<Lesson, 'sections' | 'examples'>): LessonExample[] => [
  ...lesson.sections.flatMap((section) => section.examples ?? []),
  ...lesson.examples,
]

/** Every example with the rules colored in it, in page order: a section's own (its `highlight`, else the lesson's focus rules), then the lesson's. */
export const examplesWithRules = (lesson: Lesson): { example: LessonExample; highlight: readonly RuleId[] }[] => [
  ...lesson.sections.flatMap((section) =>
    (section.examples ?? []).map((example) => ({ example, highlight: section.highlight ?? lesson.focusRules })),
  ),
  ...lesson.examples.map((example) => ({ example, highlight: lesson.focusRules })),
]

/**
 * The words the lessons' excerpts show, as `surah:ayah:position` keys (unique): what fetch-quran
 * fetches their text and timings for. `markupOf` gives each example's verse markup, so the words
 * are read exactly as the page shows them (exampleExcerpt).
 */
export function excerptWordKeys(markupOf: (key: VerseKey) => string | undefined, lessons: readonly Lesson[] = LESSONS): WordKey[] {
  const keys = new Set<WordKey>()
  for (const lesson of lessons) {
    for (const { example, highlight } of examplesWithRules(lesson)) {
      const markup = markupOf(example.verseKey)
      if (markup === undefined) throw new Error(`${example.verseKey}: no verse markup`)
      for (const position of exampleExcerpt(markup, highlight, example)?.positions ?? []) {
        keys.add(`${example.verseKey}:${position}`)
      }
    }
  }
  return [...keys]
}

/** The lesson immediately before/after `id` in `lessons` order (default LESSONS); undefined at either end. */
export function adjacentLessons(
  id: string,
  lessons: readonly Lesson[] = LESSONS,
): { prev?: Lesson; next?: Lesson } {
  const index = lessons.findIndex((l) => l.id === id)
  if (index === -1) return {}
  return { prev: lessons[index - 1], next: lessons[index + 1] }
}
