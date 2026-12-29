import type { Locale } from '../i18n/bilingual'
import type { LessonExample } from '../lessons/types'
import { wordRefParts } from '../lessons/wordRefs'

/** A `getByText` matcher for an example's note as the page shows it: the words it names are elements of their own. */
export function noteShown(example: LessonExample, locale: Locale) {
  const shown = wordRefParts(example.note[locale], example.verseKey)
    .map((part) => ('text' in part ? part.text : part.word))
    .join('')
  return (_: string, element: Element | null) => element?.tagName === 'SPAN' && element.textContent === shown
}
