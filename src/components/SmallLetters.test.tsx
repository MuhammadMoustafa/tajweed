import { cleanup, fireEvent, render, screen, waitForElementToBeRemoved } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { LocaleProvider } from '../i18n/LocaleProvider'
import { ui } from '../i18n/ui'
import { foundationsHarakat } from '../lessons/foundations-harakat'
import type { QuizChoiceQuestion } from '../lessons/types'
import { CUSTOM_RULES } from '../tajweed/rules'
import { showAllSteps } from '../test/steps'
import { LessonView } from './LessonView'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

const { sections, quiz } = foundationsHarakat
const open = (locale: 'ar' | 'en') => {
  localStorage.setItem('tajweed.locale', locale)
  return render(
    <LocaleProvider>
      <LessonView lesson={foundationsHarakat} />
    </LocaleProvider>,
  )
}
const nextButton = (container: HTMLElement) => container.querySelector<HTMLElement>('.step-next button')

describe('the stepped harakat lesson', () => {
  it.each(['ar', 'en'] as const)('shows one more step at a time, then the quiz link (%s)', (locale) => {
    const { container } = open(locale)
    const headings = () => [...container.querySelectorAll('.step h3')].map((h) => h.textContent)
    for (let shown = 1; shown <= sections.length; shown++) {
      expect(headings()).toEqual(sections.slice(0, shown).map((s) => s.heading![locale]))
      if (shown < sections.length) {
        expect(nextButton(container)).toHaveTextContent(ui.stepNext[locale])
        fireEvent.click(nextButton(container)!)
      }
    }
    expect(nextButton(container)).toBeNull()
    expect(container.querySelector('.step-next a')).toHaveAttribute('href', '#/lesson/foundations-harakat/quiz')
  })

  it.each(['ar', 'en'] as const)('colors the small alif, waw and ya and nothing else (%s)', (locale) => {
    const { container } = open(locale)
    showAllSteps(container)
    const spans = [...container.querySelectorAll<HTMLElement>('.quran span[title]')]
    expect(spans.map((s) => s.textContent!.replace('\u2060', ''))).toEqual(['\u0670', '\u06E5', '\u06E6'])
    spans.forEach((s) => expect(s.title).toBe(CUSTOM_RULES.small_letter.name[locale]))
  })

  it('keeps a check after a wrong answer and removes it after the right one', async () => {
    const { container } = open('en')
    fireEvent.click(nextButton(container)!)
    fireEvent.click(nextButton(container)!)
    const question = quiz![sections[2].check!] as QuizChoiceQuestion
    const option = (i: number) => screen.getByRole('button', { name: question.options[i].en })
    fireEvent.click(option((question.correctIndex + 1) % question.options.length))
    expect(screen.getByRole('status')).toHaveTextContent(ui.stepWrong.en)
    fireEvent.click(option(question.correctIndex))
    expect(screen.getByRole('status')).toHaveTextContent(ui.stepRight.en)
    await waitForElementToBeRemoved(() => container.querySelector('.step-check'), { timeout: 5000 })
  })
})
