import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { LocaleProvider } from '../i18n/LocaleProvider'
import { foundationsHarakat } from '../lessons/foundations-harakat'
import { CUSTOM_RULES } from '../tajweed/rules'
import { LessonView } from './LessonView'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

describe('the small letters section', () => {
  it.each(['ar', 'en'] as const)('colors the small alif, waw and ya and nothing else (%s)', (locale) => {
    localStorage.setItem('tajweed.locale', locale)
    const { container } = render(
      <LocaleProvider>
        <LessonView lesson={foundationsHarakat} />
      </LocaleProvider>,
    )
    const spans = [...container.querySelectorAll<HTMLElement>('.quran span[title]')]
    expect(spans.map((s) => s.textContent!.replace('\u2060', ''))).toEqual(['\u0670', '\u06E5', '\u06E6'])
    spans.forEach((s) => expect(s.title).toBe(CUSTOM_RULES.small_letter.name[locale]))
    const section = foundationsHarakat.sections[2]
    expect([...container.querySelectorAll('.example h4')].map((h) => h.textContent)).toEqual(section.examples!.map((e) => e.title![locale]))
  })
})
