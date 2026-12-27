import { useLocale } from '../i18n/LocaleProvider'
import { formatScore, ui } from '../i18n/ui'
import { hasQuiz } from '../lessons/quiz'
import type { Lesson } from '../lessons/types'
import { bestAttempt, lastAttempt, passesQuiz, useProgress } from '../progress'
import { DIFFICULTY_LABEL } from '../quiz/difficultyLabel'

interface LessonCardProps {
  lesson: Lesson
  isNext: boolean
}

/**
 * One lesson's card on the home page (src/components/LessonList.tsx). Not itself a link: it's a
 * container with two separate interactive children, so no link ends up nested inside another.
 * The lesson link's ::after covers the whole card (one tap target); the quiz panel sits above it.
 * - Main part (inline-start): the link to the lesson, its title, summary and learned/next mark.
 * - Quiz side panel (inline-end, stacking under the main part on narrow phones): the best/last
 *   grade plus a "Retry quiz" link for a learned lesson with attempts, otherwise a "Take the quiz"
 *   link, with the last attempt's score under it when there is one.
 *   Omitted entirely when the lesson has no quiz.
 */
export function LessonCard({ lesson, isNext }: LessonCardProps) {
  const { locale, t } = useLocale()
  const { isLearned, attemptsFor } = useProgress()
  const learned = isLearned(lesson.id)
  const attempts = attemptsFor(lesson.id)
  const best = bestAttempt(attempts)
  const last = lastAttempt(attempts)
  // A learned lesson, or one whose quiz was taken, has been read: review it.
  const action = t(learned || last ? ui.reviewLessonAction : ui.startLessonAction)
  const arrow = locale === 'ar' ? '‹' : '›'

  return (
    <div className={`card lesson-card${learned ? ' is-learned' : ''}${isNext ? ' is-next' : ''}`}>
      <a href={`#/lesson/${lesson.id}`} className="lesson-card-main" aria-label={`${action}: ${t(lesson.title)}`}>
        <strong>
          {t(lesson.title)}
          {learned && (
            <span className="learned-check">
              {' '}
              ✓<span className="sr-only"> {t(ui.markedAsLearned)}</span>
            </span>
          )}
          {isNext && <span className="card-badge next"> {t(ui.nextLessonBadge)}</span>}
        </strong>
        <span>{t(lesson.summary)}</span>
        <span className="lesson-card-action">
          {action} <span aria-hidden="true">{arrow}</span>
        </span>
      </a>
      {hasQuiz(lesson) && (
        <div className="lesson-card-quiz">
          {learned && best && last ? (
            <div className="lesson-card-grade">
              <span className="lesson-card-grade-best">{formatScore(locale, best.score)}</span>
              <span className="lesson-card-grade-last">
                {t(ui.lastScore)} {formatScore(locale, last.score)} · {t(DIFFICULTY_LABEL[last.difficulty])}
              </span>
              <a href={`#/lesson/${lesson.id}/quiz`} className="lesson-card-retry">
                {t(ui.retryQuizButton)}
              </a>
            </div>
          ) : (
            <div className="lesson-card-grade">
              <a href={`#/lesson/${lesson.id}/quiz`} className="lesson-card-quiz-link">
                {t(ui.takeQuizButton)}
              </a>
              {!learned && last && (
                // A passing score on an unlearned lesson means the learner unmarked it: not a failure.
                <span className={`lesson-card-attempt${passesQuiz(last.score) ? '' : ' is-failed'}`}>
                  {t(ui.lastScore)} {formatScore(locale, last.score)}
                  {!passesQuiz(last.score) && ` · ${t(ui.quizNotPassed)}`}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
