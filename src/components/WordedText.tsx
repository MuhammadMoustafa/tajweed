import { wordRefParts } from '../lessons/wordRefs'
import type { VerseKey } from '../lessons/types'

/**
 * A lesson string with the words it names (`{w5}`, see src/lessons/wordRefs.ts) shown themselves, in
 * the Quran font on a soft band. `<bdi>` keeps each word from reordering the sentence around it.
 */
export function WordedText({ text, verseKey }: { text: string; verseKey?: VerseKey }) {
  return wordRefParts(text, verseKey).map((part, i) =>
    'text' in part ? (
      part.text
    ) : (
      <bdi key={i} className="named-word" lang="ar" dir="rtl">
        {part.word}
      </bdi>
    ),
  )
}
