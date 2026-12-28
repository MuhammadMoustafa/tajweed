import { useEffect, useMemo, useState } from 'react'
import { loadQuizPool } from '../data/quizPool'
import { useLocale } from '../i18n/LocaleProvider'
import { ui } from '../i18n/ui'
import type { Lesson } from '../lessons/types'
import { DIFFICULTY_LABEL } from '../quiz/difficultyLabel'
import { drawQuiz, usesPool } from '../quiz/draw'
import { DIFFICULTIES, type Difficulty, type QuizPool } from '../quiz/pool'
import { createRng, randomSeed } from '../quiz/random'
import { LessonNav } from './LessonNav'
import { Quiz } from './Quiz'

/**
 * A lesson's quiz page (#/lesson/<id>/quiz). Each attempt is drawn from the lesson's examples,
 * its authored questions and, where the lesson uses it (usesPool), the whole-Quran pool at the
 * chosen difficulty; `seed` makes an attempt reproducible (tests), otherwise every visit and "New questions" is fresh.
 */
export function QuizPage({ lesson, seed: initialSeed }: { lesson: Lesson; seed?: number }) {
  const { t } = useLocale()
  const pooled = usesPool(lesson)
  // undefined while loading; null if it couldn't load (offline before the first visit cached it).
  const [pool, setPool] = useState<QuizPool | null>()
  const [difficulty, setDifficulty] = useState<Difficulty>('easy')
  const [seed, setSeed] = useState(() => initialSeed ?? randomSeed())

  useEffect(() => {
    if (!pooled) return
    let live = true
    loadQuizPool().then(
      (loaded) => live && setPool(loaded),
      () => live && setPool(null),
    )
    return () => {
      live = false
    }
  }, [pooled])

  const questions = useMemo(
    () =>
      pooled && pool === undefined
        ? undefined
        : drawQuiz({ lesson, difficulty, pool: pool ?? undefined, rng: createRng(seed) }),
    [lesson, pooled, pool, difficulty, seed],
  )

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
        {pooled && (
          <div className="difficulty" role="radiogroup" aria-label={t(ui.difficulty)}>
            <span>{t(ui.difficulty)}:</span>
            {DIFFICULTIES.map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={difficulty === d}
                className={difficulty === d ? 'selected' : undefined}
                onClick={() => setDifficulty(d)}
              >
                {t(DIFFICULTY_LABEL[d])}
              </button>
            ))}
          </div>
        )}
        <button type="button" className="new-questions" onClick={() => setSeed(randomSeed())}>
          ↻ {t(ui.newQuestions)}
        </button>
      </div>

      {questions ? (
        <Quiz key={`${difficulty}-${seed}`} questions={questions} lessonId={lesson.id} difficulty={difficulty} />
      ) : (
        <p role="status">{t(ui.loadingQuiz)}</p>
      )}

      <LessonNav lessonId={lesson.id} />
    </article>
  )
}
