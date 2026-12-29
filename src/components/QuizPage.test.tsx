import { fireEvent, render, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LocaleProvider } from '../i18n/LocaleProvider'
import { ui } from '../i18n/ui'
import { adjacentLessons, findLesson } from '../lessons'
import { QUIZ_LENGTH } from '../quiz/draw'
import { QuizPage } from './QuizPage'

const renderPage = (id: string, seed = 1) => {
  const { container } = render(
    <LocaleProvider>
      <QuizPage lesson={findLesson(id)!} seed={seed} />
    </LocaleProvider>,
  )
  return { container, screen: within(container) }
}

const drawnVerses = (container: HTMLElement) =>
  [...container.querySelectorAll('.quiz-question[data-verse]')].map((el) => el.getAttribute('data-verse'))

describe('QuizPage', () => {
  it('links to the lessons before and after, like the lesson page', () => {
    const { container } = renderPage('qalqalah')
    const { prev, next } = adjacentLessons('qalqalah')
    expect(container.querySelector('.lesson-nav-prev')).toHaveAttribute('href', `#/lesson/${prev!.id}`)
    expect(container.querySelector('.lesson-nav-next')).toHaveAttribute('href', `#/lesson/${next!.id}`)
  })

  it('loads the pool and draws a full attempt with a link back to the lesson', async () => {
    const { container, screen } = renderPage('qalqalah')
    await waitFor(() => expect(container.querySelectorAll('.quiz-question')).toHaveLength(QUIZ_LENGTH))
    expect(screen.getByRole('link', { name: 'Back to the lesson' })).toHaveAttribute('href', '#/lesson/qalqalah')
    // Quran text in questions is Arabic and right-to-left whatever the UI language.
    for (const quran of container.querySelectorAll('.quiz .quran')) {
      expect(quran).toHaveAttribute('lang', 'ar')
      expect(quran).toHaveAttribute('dir', 'rtl')
    }
  })

  it('asks other verses on "New questions" and on the next visit', async () => {
    localStorage.clear()
    const attempt = async (container: HTMLElement) => {
      await waitFor(() => expect(container.querySelectorAll('.quiz-question')).toHaveLength(QUIZ_LENGTH))
      return drawnVerses(container)
    }
    const first = renderPage('qalqalah')
    const before = await attempt(first.container)
    fireEvent.click(first.screen.getByRole('button', { name: /New questions/ }))
    const second = await attempt(first.container)
    // The same seed again, as a later visit: what was asked is remembered.
    const third = await attempt(renderPage('qalqalah').container)
    expect(second.filter((v) => v !== null && before.includes(v))).toEqual([])
    expect(third).not.toEqual(before)
  })

  it('has no difficulty control on a pooled lesson, only New questions', async () => {
    const { container, screen } = renderPage('natural-madd')
    await waitFor(() => expect(container.querySelectorAll('.quiz-question')).toHaveLength(QUIZ_LENGTH))
    expect(container.querySelector('.quiz-choice')).toBeNull()
    expect(screen.getByRole('button', { name: /New questions/ })).toBeInTheDocument()
  })

  it('shows only the authored questions for a lesson without focus rules', () => {
    const { container } = renderPage('makharij')
    expect(container.querySelectorAll('.quiz-question')).toHaveLength(findLesson('makharij')!.quiz!.length)
  })

  it('keeps a surah quiz to its surahs', () => {
    const { container } = renderPage('practice-nas')
    for (const verse of drawnVerses(container)) expect(verse).toMatch(/^114:/)
    expect(container.querySelector('.summary')).toHaveTextContent(ui.quizSurahScope.en)
  })
})
