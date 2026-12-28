import { useMemo, useState } from 'react'
import { useQuizPool } from '../data/quizPool'
import { useLocale } from '../i18n/LocaleProvider'
import { ui } from '../i18n/ui'
import type { Lesson } from '../lessons/types'
import { drawQuiz, usesPool } from '../quiz/draw'
import type { Difficulty } from '../quiz/pool'
import { createRng, randomSeed } from '../quiz/random'
import { LessonNav } from './LessonNav'
import { Quiz } from './Quiz'
import { DifficultyChoice, NewQuestionsButton } from './QuizControls'

/**
 * A lesson's quiz page (#/lesson/<id>/quiz). Each attempt is drawn from the lesson's examples,
 * its authored questions and, where the lesson uses it (usesPool), the whole-Quran pool at the
 * chosen difficulty; `seed` makes an attempt reproducible (tests), otherwise every visit and "New questions" is fresh.
 */
export function QuizPage({ lesson, seed: initialSeed }: { lesson: Lesson; seed?: number }) {
  const { t } = useLocale()
  const pooled = usesPool(lesson)
  const pool = useQuizPool(pooled)
  const [difficulty, setDifficulty] = useState<Difficulty>('easy')
  const [seed, setSeed] = useState(() => initialSeed ?? randomSeed())

  const questions = useMemo(
    () =>
      pooled && pool === undefined
        ? undefined
        : drawQuiz({ lesson, difficulty, pool: pool ?? undefined, rng: createRng(seed) }),
    [lesson, pooled, pool, difficulty, seed],
  )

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
      {(pooled || lesson.quizOnItsSurahs) && (
        <p className="summary">{t(lesson.quizOnItsSurahs ? ui.quizSurahScope : ui.quizScope)}</p>
      )}

      <div className="quiz-controls">
        {pooled && <DifficultyChoice value={difficulty} onChange={setDifficulty} />}
        <NewQuestionsButton onSeed={setSeed} />
      </div>

      {questions ? (
        <Quiz
          key={`${difficulty}-${seed}`}
          questions={questions}
          lessonId={lesson.id}
          difficulty={difficulty}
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
