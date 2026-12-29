import { render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { LocaleProvider } from '../i18n/LocaleProvider'
import { findLesson } from '../lessons'
import { TAJWEED_RULES } from '../tajweed/rules'
import { LessonView } from './LessonView'

afterEach(() => localStorage.clear())

const lesson = findLesson('madd-lazim')!

describe.each(['ar', 'en'] as const)('harfi necessary madd in %s', (locale) => {
  const view = () => {
    localStorage.setItem('tajweed.locale', locale)
    return render(
      <LocaleProvider>
        <LessonView lesson={lesson} />
      </LocaleProvider>,
    ).container
  }

  it('spells each letter name right to left, coloring only a three-letter name’s madd letter', () => {
    const container = view()
    const rows = Array.from(container.querySelectorAll('.spellings li'), (row) => {
      const letters = row.querySelector('.spelling-letters')!
      expect([letters.getAttribute('lang'), letters.getAttribute('dir')]).toEqual(['ar', 'rtl'])
      return Array.from(letters.children, (box) => (box.getAttribute('title') ? `[${box.textContent}]` : box.textContent)).join(' ')
    })
    expect(rows).toEqual(['ل [ا] م', 'ن [و] ن', 'ح ا', 'أ ل ف'])
    const colored = container.querySelector<HTMLElement>('.spellings [title]')!
    expect(colored.title).toBe(TAJWEED_RULES.madda_necessary.name[locale])
    expect(colored.style.color).toBe('var(--tj-madd-necessary)')
  })

  it('lists each name’s verdict under its opening, with only the necessary madd colored', () => {
    const examples = Array.from(view().querySelectorAll('.example')).slice(-2)
    expect(examples.map((e) => Array.from(e.querySelectorAll('.example-point strong'), (s) => s.textContent))).toEqual(
      lesson.sections.flatMap((s) => s.examples ?? []).slice(-2).map((e) => e.points!.map((p) => p.label[locale])),
    )
    for (const example of examples) {
      const colored = Array.from(example.querySelectorAll('.quran [title]'))
      expect(colored.map((span) => span.getAttribute('title'))).toEqual([TAJWEED_RULES.madda_necessary.name[locale]])
    }
  })
})
