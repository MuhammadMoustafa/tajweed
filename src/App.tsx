import { lazy, Suspense, useEffect } from 'react'
import { RouteErrorBoundary } from './components/RouteErrorBoundary'
import { LessonList } from './components/LessonList'
import { SiteHeader } from './components/SiteHeader'
import { ProgressPage } from './components/ProgressPage'
import { useLocale } from './i18n/LocaleProvider'
import { ui } from './i18n/ui'
import { findLesson } from './lessons'
import { hasQuiz } from './lessons/quiz'
import { letterNameOf, letterOfId } from './letters/ids'
import { reloadOnFailedImport } from './reloadOnFailedImport'
import { UpdateBanner } from './update/UpdateBanner'
import { useHashRoute } from './useHashRoute'

// The lesson and quiz pages carry the animations, the verse data and the matn: loaded on demand as
// their own chunks (the service worker precaches them, so this still works offline), which keeps
// the first download to the home page and the chunk under the build's 500 kB warning as lessons grow.
// A page open since before a deploy can no longer find its old chunks: reloadOnFailedImport.
const LessonView = lazy(() =>
  reloadOnFailedImport(() => import('./components/LessonView')).then((m) => ({ default: m.LessonView })),
)
const QuizPage = lazy(() =>
  reloadOnFailedImport(() => import('./components/QuizPage')).then((m) => ({ default: m.QuizPage })),
)
const ReviewPage = lazy(() =>
  reloadOnFailedImport(() => import('./components/ReviewPage')).then((m) => ({ default: m.ReviewPage })),
)
const LettersPage = lazy(() =>
  reloadOnFailedImport(() => import('./components/LettersPage')).then((m) => ({ default: m.LettersPage })),
)
const LetterView = lazy(() =>
  reloadOnFailedImport(() => import('./components/LetterView')).then((m) => ({ default: m.LetterView })),
)
const AboutPage = lazy(() =>
  reloadOnFailedImport(() => import('./components/AboutPage')).then((m) => ({ default: m.AboutPage })),
)

export function App() {
  const { t } = useLocale()
  const route = useHashRoute()
  const lesson = route.page === 'lesson' || route.page === 'quiz' ? findLesson(route.id) : undefined
  const letter = route.page === 'letter' ? letterOfId(route.id) : undefined
  const onQuiz = route.page === 'quiz'

  useEffect(() => {
    const parts =
      route.page === 'progress'
        ? [t(ui.progressTitle)]
        : route.page === 'review'
          ? [t(ui.reviewTitle)]
        : route.page === 'about'
          ? [t(ui.aboutTitle)]
        : route.page === 'letters' || route.page === 'letter'
          ? [...(letter ? [t(letterNameOf(letter))] : []), t(ui.lettersTitle)]
          : lesson
            ? [...(onQuiz ? [t(ui.quizTitle)] : []), t(lesson.title)]
            : []
    document.title = [...parts, t(ui.appTitle)].join(' · ')
    window.scrollTo(0, 0)
  }, [route.page, lesson, letter, onQuiz, t])

  return (
    <>
      <SiteHeader route={route} />
      <main>
        <UpdateBanner />
        <RouteErrorBoundary key={JSON.stringify(route)}>
        <Suspense fallback={null}>
        {route.page === 'home' && <LessonList />}
        {route.page === 'progress' && <ProgressPage />}
        {route.page === 'review' && <ReviewPage />}
        {route.page === 'about' && <AboutPage />}
        {route.page === 'letters' && <LettersPage />}
        {route.page === 'letter' && (letter ? <LetterView key={letter} letter={letter} /> : <p>{t(ui.letterNotFound)}</p>)}
        {route.page === 'lesson' && (lesson ? <LessonView key={lesson.id} lesson={lesson} /> : <p>{t(ui.lessonNotFound)}</p>)}
        {route.page === 'quiz' &&
          (lesson && hasQuiz(lesson) ? <QuizPage key={lesson.id} lesson={lesson} /> : <p>{t(ui.lessonNotFound)}</p>)}
        </Suspense>
        </RouteErrorBoundary>
      </main>
    </>
  )
}
