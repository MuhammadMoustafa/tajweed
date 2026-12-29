import { render, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ui } from '../i18n/ui'
import { allExamples, findLesson } from '../lessons'
import { createRng } from '../quiz/random'
import { drawQuiz } from '../quiz/draw'
import { LocaleProvider } from '../i18n/LocaleProvider'
import { noteShown } from '../test/notes'
import { LessonView } from './LessonView'

// Per lesson, the ayat under each section (in section order). These are the whole set of the
// lesson's examples: nothing is left at the end, repeated or dropped.
const PLACED: Record<string, string[][]> = {
  'foundations-shaddah-tanween': [['1:1'], ['112:4']],
  'foundations-basmala': [[], ['1:1']],
  idgham: [[], [], ['99:7', '104:2'], ['100:11', '81:25']],
  'meem-sakinah': [[], ['105:4'], ['104:8'], ['105:2', '1:7']],
  'idgham-letters': [[], ['2:16', '2:60', '27:28'], ['109:4', '43:39', '11:42'], ['23:93', '77:20']],
  'muttasil-munfasil': [[], ['110:1', '85:1'], ['74:1', '97:1'], []],
  'madd-lazim': [[], [], ['1:7', '10:51'], [], [], ['2:1', '68:1'], []],
  'other-madd': [[], ['1:4'], ['106:1', '106:4'], ['78:6'], []],
  'badal-silah': [[], ['106:1', '106:4'], ['25:69', '39:7', '110:3', '104:3'], [], []],
  ra: [[], [], ['1:2', '1:7'], ['85:21', '83:9', '110:3', '78:21', '12:81'], ['97:1', '103:1', '67:14']],
  waqf: [[], ['54:6', '89:17', '3:74', '110:3', '2:2'], ['83:9', '78:6', '101:1'], []],
  'imalah-tashil-ishmam': [['11:41'], ['41:44'], ['12:11']],
  'hafs-two-ways': [['49:11'], ['30:54'], ['27:36']],
  'idgham-complete-incomplete': [[], ['99:7', '104:2'], ['27:22', '5:28'], ['100:11', '81:25']],
}

afterEach(() => localStorage.clear())

const keysIn = (element: Element) =>
  Array.from(element.querySelectorAll('.example .verse-key'), (e) => e.getAttribute('data-verse-key'))

describe.each(Object.entries(PLACED))('examples under each section: %s', (id, placed) => {
  const lesson = findLesson(id)!

  it.each(['ar', 'en'] as const)('renders each section’s own examples in %s, and nothing at the end', (locale) => {
    localStorage.setItem('tajweed.locale', locale)
    const { container } = render(
      <LocaleProvider>
        <LessonView lesson={lesson} />
      </LocaleProvider>,
    )
    const sections = Array.from(container.querySelectorAll('.lesson-text > section'))
    expect(sections.map(keysIn)).toEqual(placed)
    expect(keysIn(container)).toEqual(placed.flat())
    expect(within(container).queryByRole('heading', { name: ui.examples[locale] })).toBeNull()
    sections.forEach((section, i) => {
      for (const example of lesson.sections[i].examples ?? []) {
        expect(within(section as HTMLElement).getByText(noteShown(example, locale))).toBeInTheDocument()
      }
    })
    const legend = container.querySelector('.legend')
    expect(legend === null).toBe(lesson.focusRules.length === 0)
    const first = container.querySelector('.example')!
    if (legend) expect(legend.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('keeps every example in the lesson’s whole set, and the quiz can ask about each', () => {
    expect(allExamples(lesson).map((e) => e.verseKey)).toEqual(placed.flat())
    if (lesson.focusRules.length === 0) return
    const asked = new Set(
      Array.from({ length: 200 }, (_, seed) => drawQuiz({ lesson, rng: createRng(seed) }))
        .flat()
        .flatMap((q) => (q.kind === 'choice' ? [] : [q.verseKey])),
    )
    // Stopping examples that print no stop sign: there is no letter to ask for.
    const unasked = id === 'waqf' ? ['83:9', '78:6', '101:1'] : []
    expect([...asked]).toEqual(expect.arrayContaining(placed.flat().filter((key) => !unasked.includes(key))))
    for (const key of unasked) expect([...asked]).not.toContain(key)
  })
})
