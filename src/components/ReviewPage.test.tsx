import { act, fireEvent, render, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { LocaleProvider } from '../i18n/LocaleProvider'
import { ui } from '../i18n/ui'
import { findLesson } from '../lessons'
import { attemptsForLesson, REVIEW_ATTEMPTS_ID, setLessonLearned, resetAllProgress } from '../progress'
import { REVIEW_LENGTH } from '../quiz/draw'
import { ReviewPage } from './ReviewPage'

const renderPage = (seed = 1) => {
  const { container } = render(
    <LocaleProvider>
      <ReviewPage seed={seed} />
    </LocaleProvider>,
  )
  return { container, screen: within(container) }
}

const questions = (container: HTMLElement) => [...container.querySelectorAll('.quiz-question')]
const full = (container: HTMLElement) => waitFor(() => expect(questions(container)).toHaveLength(REVIEW_LENGTH))
const drawn = (container: HTMLElement) => questions(container).map((el) => el.getAttribute('data-verse'))

/** Taps the first letter of every tap question and picks the first option of every other one. */
function answerAll(container: HTMLElement) {
  for (const question of questions(container)) {
    fireEvent.click(question.querySelector(question.getAttribute('data-kind') === 'tap' ? '.tap' : '.quiz-option')!)
  }
}

beforeEach(() => {
  localStorage.clear()
  resetAllProgress()
})

afterEach(() => {
  localStorage.clear()
})

describe('ReviewPage', () => {
  it('draws a full review of all rules, with "Learned" unavailable and explained when nothing is learned', async () => {
    const { container, screen } = renderPage()
    await full(container)
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(ui.reviewTitle.en)
    expect(screen.getByRole('radio', { name: 'All' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: 'Learned' })).toBeDisabled()
    expect(screen.getByText(ui.reviewNothingLearned.en)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to lessons' })).toHaveAttribute('href', '#/')
    for (const quran of container.querySelectorAll('.quiz .quran')) {
      expect(quran).toHaveAttribute('lang', 'ar')
      expect(quran).toHaveAttribute('dir', 'rtl')
    }
  })

  it('redraws on another level, on the learned rules, and on "New questions"', async () => {
    act(() => setLessonLearned('qalqalah', true))
    const { container, screen } = renderPage()
    await full(container)
    const easy = drawn(container)

    fireEvent.click(screen.getByRole('radio', { name: 'Hard' }))
    expect(drawn(container)).not.toEqual(easy)

    fireEvent.click(screen.getByRole('radio', { name: 'Learned' }))
    expect(screen.getByRole('radio', { name: 'Learned' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.queryByText(ui.reviewNothingLearned.en)).toBeNull()
    for (const q of questions(container).filter((el) => el.getAttribute('data-kind') === 'tap')) {
      expect(q.querySelector('.quiz-prompt')).toHaveTextContent(/qalqalah/i)
    }
    const learned = drawn(container)

    fireEvent.click(screen.getByRole('button', { name: /New questions/ }))
    expect(drawn(container)).not.toEqual(learned)
  })

  it('scores an attempt, links the lessons to go over, and records it without marking anything learned', async () => {
    const { container } = renderPage()
    await full(container)
    answerAll(container)
    fireEvent.click(within(container).getByRole('button', { name: 'Check answers' }))

    const wrong = questions(container).filter((q) => q.querySelector('.quiz-feedback.wrong'))
    expect(wrong.length).toBeGreaterThan(0)
    expect(container.querySelector('.quiz-score')).toHaveTextContent(`${REVIEW_LENGTH - wrong.length} / ${REVIEW_LENGTH}`)
    const links = [...container.querySelectorAll('.review-topics a')]
    expect(links.length).toBeGreaterThan(0)
    for (const link of links) {
      const lesson = findLesson(link.getAttribute('href')!.replace('#/lesson/', ''))!
      expect(link).toHaveTextContent(lesson.title.en)
    }
    expect(attemptsForLesson(REVIEW_ATTEMPTS_ID)).toHaveLength(1)
    expect(attemptsForLesson(REVIEW_ATTEMPTS_ID)[0].score.total).toBe(REVIEW_LENGTH)
  })

  it('is in Arabic when the language is', async () => {
    localStorage.setItem('tajweed.locale', 'ar')
    const { container, screen } = renderPage()
    await full(container)
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(ui.reviewTitle.ar)
    expect(screen.getByRole('radiogroup', { name: ui.reviewScope.ar })).toBeInTheDocument()
    expect(screen.getByText(ui.reviewNothingLearned.ar)).toBeInTheDocument()
  })
})
