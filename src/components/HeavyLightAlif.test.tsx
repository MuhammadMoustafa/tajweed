import { render, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { LocaleProvider } from '../i18n/LocaleProvider'
import { noteShown } from '../test/notes'
import { findLesson } from '../lessons'
import { LessonView } from './LessonView'

afterEach(() => localStorage.clear())

const heavyLight = findLesson('heavy-light')!
const alifIndex = heavyLight.sections.findIndex((s) => s.heading?.en === 'Alif: heavy or light')

describe.each(['ar', 'en'] as const)('heavy-light alif section in %s', (locale) => {
  it('renders its heading, text and four examples, each with its note and colored letters', () => {
    localStorage.setItem('tajweed.locale', locale)
    const { container } = render(
      <LocaleProvider>
        <LessonView lesson={heavyLight} />
      </LocaleProvider>,
    )
    const section = container.querySelectorAll('.lesson-text > section')[alifIndex] as HTMLElement
    const alif = heavyLight.sections[alifIndex]
    expect(within(section).getByRole('heading', { level: 3, name: alif.heading![locale] })).toBeInTheDocument()
    expect(within(section).getByText(alif.body![locale])).toBeInTheDocument()

    const examples = section.querySelectorAll('.example')
    expect(examples).toHaveLength(4)
    alif.examples!.forEach((example, i) => {
      const box = examples[i] as HTMLElement
      expect(within(box).getByText(noteShown(example, locale))).toBeInTheDocument()
      const colored = Array.from(box.querySelectorAll('.quran [title]'))
      // Letters of one rule that touch are one span, so one or two spans hold the marked letters.
      expect(colored.length, example.verseKey).toBeGreaterThanOrEqual(1)
    })
  })
})
