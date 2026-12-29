import { useEffect, useMemo, useState } from 'react'
import { useQuizPool } from '../data/quizPool'
import { useLocale } from '../i18n/LocaleProvider'
import { ui } from '../i18n/ui'
import type { Lesson } from '../lessons/types'
import { askedQuestions, recordAskedQuestions } from '../progress'
import { askedKey, drawQuiz, usesPool } from '../quiz/draw'
import { createRng, randomSeed } from '../quiz/random'
import { LessonNav } from './LessonNav'
import { Quiz } from './Quiz'
import { NewQuestionsButton } from './QuizControls'

/**
 * A lesson's quiz page (#/lesson/<id>/quiz). Each attempt is drawn from the lesson's examples,
 * its authored questions and, where the lesson uses it (usesPool), the whole-Quran pool, passing
 * over what earlier attempts asked (askedQuestions). `seed` makes an attempt reproducible with the
 * same history (tests), otherwise every visit and "New questions" is fresh.
 */
export function QuizPage({ lesson, seed: initialSeed }: { lesson: Lesson; seed?: number }) {
  const { t } = useLocale()
  const pooled = usesPool(lesson)
  const pool = useQuizPool(pooled)
  const [seed, setSeed] = useState(() => initialSeed ?? randomSeed())

  const questions = useMemo(
    () =>
      pooled && pool === undefined
        ? undefined
        : drawQuiz({ lesson, pool: pool ?? undefined, rng: createRng(seed), history: askedQuestions(lesson.id) }),
    [lesson, pooled, pool, seed],
  )

  useEffect(() => {
    if (questions) recordAskedQuestions(lesson.id, questions.map(askedKey))
  }, [lesson.id, questions])

  const newAttempt = () => {
    setSeed(randomSeed())
    window.scrollTo(0, 0)
  }

  return (
    <article className="lesson quiz-page">
      <a href={`#/lesson/${lesson.id}`} className="back">
        {t(ui.backToLesson)}
      </a>
      <h2>{t(lesson.title)}</h2>
      {lesson.focusRules.length > 0 && (
        <p className="summary">{t(lesson.quizOnItsSurahs ? ui.quizSurahScope : ui.quizScope)}</p>
      )}

      <div className="quiz-controls">
        <NewQuestionsButton onSeed={setSeed} />
      </div>

      {questions ? (
        <Quiz
          key={seed}
          questions={questions}
          lessonId={lesson.id}
          // A lesson without focus rules has only its own questions: there is no other set to draw.
          onNewQuestions={lesson.focusRules.length > 0 ? newAttempt : undefined}
        />
      ) : (
        <p role="status">{t(ui.loadingQuiz)}</p>
      )}

      <LessonNav lessonId={lesson.id} />
    </article>
  )
}
