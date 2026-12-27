import { render, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { LocaleProvider } from '../i18n/LocaleProvider'
import type { Lesson } from '../lessons/types'
import { recordQuizAttempt, setLessonLearned } from '../progress'
import { LessonCard } from './LessonCard'

const baseLesson: Lesson = {
  id: 'test-lesson',
  order: 1,
  title: { ar: 'درس تجريبي', en: 'Test lesson' },
  summary: { ar: 'ملخص الدرس', en: 'Lesson summary' },
  sections: [],
  focusRules: ['madda_normal'],
  examples: [],
  reviewed: true,
}

const lessonWithoutQuiz: Lesson = { ...baseLesson, id: 'no-quiz-lesson', focusRules: [], quiz: undefined }

const renderCard = (lesson: Lesson) => {
  const { container } = render(
    <LocaleProvider>
      <LessonCard lesson={lesson} isNext={false} />
    </LocaleProvider>,
  )
  return { container, screen: within(container) }
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  localStorage.clear()
})

const fail = () => recordQuizAttempt(baseLesson.id, 'easy', [{ correct: true }, { correct: false }])

describe('LessonCard primary action', () => {
  const cases: [string, () => void, string, string][] = [
    ['new', () => {}, 'Start lesson', 'ابدأ الدرس'],
    ['attempted', fail, 'Review lesson', 'راجع الدرس'],
    ['learned', () => setLessonLearned(baseLesson.id, true), 'Review lesson', 'راجع الدرس'],
  ]
  for (const [name, arrange, en, ar] of cases) {
    it(`labels the ${name} card's lesson link in English and Arabic`, () => {
      arrange()
      const { container } = renderCard(baseLesson)
      const link = container.querySelector('.lesson-card-main')
      expect(link).toHaveAttribute('href', `#/lesson/${baseLesson.id}`)
      expect(link).toHaveAttribute('aria-label', `${en}: Test lesson`)
      expect(container.querySelector('.lesson-card-action')?.textContent).toBe(`${en} ›`)
    })
    it(`uses a leading-direction arrow in Arabic for ${name}`, () => {
      arrange()
      localStorage.setItem('tajweed.locale', 'ar')
      const { container } = renderCard(baseLesson)
      expect(container.querySelector('.lesson-card-main')).toHaveAttribute('aria-label', `${ar}: درس تجريبي`)
      expect(container.querySelector('.lesson-card-action')?.textContent).toBe(`${ar} ‹`)
    })
  }
})

describe('LessonCard', () => {
  it('has no nested links: the lesson link and the quiz link are separate, sibling elements', () => {
    const { container } = renderCard(baseLesson)
    const main = container.querySelector('.lesson-card-main')
    expect(main?.tagName).toBe('A')
    // The main lesson link contains no other link (e.g. the quiz side panel's).
    expect(main?.querySelector('a')).toBeNull()
    const quizLink = container.querySelector('.lesson-card-quiz-link')
    expect(quizLink?.tagName).toBe('A')
    expect(main?.contains(quizLink)).toBe(false)
  })

  it('shows no side panel for a lesson without a quiz', () => {
    const { container } = renderCard(lessonWithoutQuiz)
    expect(container.querySelector('.lesson-card-quiz')).toBeNull()
  })

  it('shows a "Take the quiz" link when there is no attempt yet', () => {
    const { container, screen } = renderCard(baseLesson)
    const link = screen.getByText('Take the quiz')
    expect(link.closest('a')).toHaveAttribute('href', `#/lesson/${baseLesson.id}/quiz`)
    expect(container.querySelector('.lesson-card-grade-best')).toBeNull()
    expect(container.querySelector('.lesson-card-attempt')).toBeNull()
  })

  it.each([
    ['en', 'Last score 1/2 · Not passed', 'Take the quiz'],
    ['ar', 'آخر نتيجة ١/٢ · لم تُجتَز', 'ابدأ الاختبار'],
  ])('shows a failed attempt under the quiz button of an unlearned lesson (%s)', (locale, text, button) => {
    localStorage.setItem('tajweed.locale', locale)
    fail()
    const { container } = renderCard(baseLesson)
    const link = container.querySelector('.lesson-card-quiz-link')!
    expect(link).toHaveTextContent(button)
    expect(link.nextElementSibling).toHaveClass('lesson-card-attempt')
    expect(link.nextElementSibling?.textContent).toBe(text)
    expect(link.nextElementSibling).toHaveClass('is-failed')
    expect(container.querySelector('.lesson-card-grade-best')).toBeNull()
  })

  it('does not call a passing score a failure on a lesson unmarked again', () => {
    recordQuizAttempt(baseLesson.id, 'easy', [{ correct: true }])
    setLessonLearned(baseLesson.id, false)
    const { container } = renderCard(baseLesson)
    expect(container.querySelector('.lesson-card-attempt')?.textContent).toBe('Last score 1/1')
    expect(container.querySelector('.lesson-card-attempt')).not.toHaveClass('is-failed')
  })

  it('shows the best/last grade and a "Retry quiz" link once a learned lesson has attempts', () => {
    setLessonLearned(baseLesson.id, true)
    recordQuizAttempt(baseLesson.id, 'easy', [{ correct: true }, { correct: true }, { correct: false }])
    recordQuizAttempt(baseLesson.id, 'medium', [{ correct: true }, { correct: false }])

    const { container, screen } = renderCard(baseLesson)
    expect(container.querySelector('.lesson-card-quiz-link')).toBeNull()
    // Best attempt: 2/3; last attempt: 1/2.
    expect(container.querySelector('.lesson-card-grade-best')).toHaveTextContent('2/3')
    expect(container.querySelector('.lesson-card-grade-last')).toHaveTextContent('1/2')

    const retry = screen.getByText('Retry quiz')
    expect(retry.closest('a')).toHaveAttribute('href', `#/lesson/${baseLesson.id}/quiz`)
  })
})
