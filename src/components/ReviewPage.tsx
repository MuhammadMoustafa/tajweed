import { useEffect, useMemo, useState } from 'react'
import { useQuizPool } from '../data/quizPool'
import { useLocale } from '../i18n/LocaleProvider'
import { ui } from '../i18n/ui'
import { LESSONS } from '../lessons'
import { askedQuestions, recordAskedQuestions, REVIEW_ATTEMPTS_ID, useProgress } from '../progress'
import { askedKey, drawReview, type ReviewQuestion } from '../quiz/draw'
import { createRng, randomSeed } from '../quiz/random'
import { Quiz } from './Quiz'
import { Choice, NewQuestionsButton } from './QuizControls'

type Scope = 'all' | 'learned'

/** The lessons of the questions answered wrong, in lesson order, linked. */
function ToGoOver({ questions, results }: { questions: readonly ReviewQuestion[]; results: readonly boolean[] }) {
  const { t } = useLocale()
  const missed = new Set(questions.filter((_, i) => !results[i]).map((q) => q.lessonId))
  if (missed.size === 0) return <p className="quiz-passed">✓ {t(ui.reviewNoneMissed)}</p>
  return (
    <div className="review-topics">
      <h4>{t(ui.reviewGoOver)}</h4>
      <ul>
        {LESSONS.filter((l) => missed.has(l.id)).map((lesson) => (
          <li key={lesson.id}>
            <a href={`#/lesson/${lesson.id}`}>{t(lesson.title)}</a>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * The full review (#/review): questions on all the rules, or on those of the learned lessons
 * (drawReview), passing over what earlier reviews asked (askedQuestions). `seed` makes an attempt
 * reproducible with the same history (tests), otherwise every visit is fresh.
 */
export function ReviewPage({ seed: initialSeed }: { seed?: number }) {
  const { t } = useLocale()
  const { learnedIds } = useProgress()
  const pool = useQuizPool(true)
  const [chosen, setChosen] = useState<Scope>('all')
  const [seed, setSeed] = useState(() => initialSeed ?? randomSeed())
  const anyLearned = LESSONS.some((l) => learnedIds.has(l.id))
  const scope: Scope = anyLearned ? chosen : 'all'
  // Only a learned-lessons review depends on what is learned: another tab's change leaves "all" be.
  const learned = scope === 'learned' ? learnedIds : undefined

  const questions = useMemo(
    () =>
      pool === undefined
        ? undefined
        : drawReview({
            learned,
            pool: pool ?? undefined,
            rng: createRng(seed),
            history: askedQuestions(REVIEW_ATTEMPTS_ID),
          }),
    [learned, pool, seed],
  )

  useEffect(() => {
    if (questions) recordAskedQuestions(REVIEW_ATTEMPTS_ID, questions.map(askedKey))
  }, [questions])

  return (
    <article className="lesson quiz-page review-page">
      <a href="#/" className="back">
        {t(ui.backToLessons)}
      </a>
      <h2>{t(ui.reviewTitle)}</h2>
      <p className="summary">{t(ui.reviewIntro)}</p>

      <div className="quiz-controls">
        <Choice<Scope>
          label={ui.reviewScope}
          options={[
            { value: 'all', label: ui.reviewAll },
            { value: 'learned', label: ui.reviewLearned, disabled: !anyLearned },
          ]}
          value={scope}
          onChange={setChosen}
        />
        {!anyLearned && <p className="summary">{t(ui.reviewNothingLearned)}</p>}
        <NewQuestionsButton onSeed={setSeed} />
      </div>

      {!questions ? (
        <p role="status">{t(ui.loadingQuiz)}</p>
      ) : questions.length === 0 ? (
        <p role="status">{t(ui.reviewNoQuestions)}</p>
      ) : (
        <Quiz
          key={`${seed}-${learned ? [...learned].join() : scope}`}
          questions={questions}
          lessonId={REVIEW_ATTEMPTS_ID}
          outcome={(results) => <ToGoOver questions={questions} results={results} />}
          onNewQuestions={() => {
            setSeed(randomSeed())
            window.scrollTo(0, 0)
          }}
        />
      )}
    </article>
  )
}
