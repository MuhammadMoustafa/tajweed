import { ANIMATIONS } from '../animations'
import { AnimationPlayer } from '../animations/player/AnimationPlayer'
import { navArrows } from '../i18n/bilingual'
import { useLocale } from '../i18n/LocaleProvider'
import { ui } from '../i18n/ui'
import type { Lesson, LessonExample, QuizChoiceQuestion } from '../lessons/types'
import { useProgress } from '../progress'
import { useEffect, useRef, useState } from 'react'
import { hasQuiz } from '../lessons/quiz'
import { AyahExample } from './AyahExample'
import { DecisionTreeWidget } from './DecisionTreeWidget'
import { LessonNav } from './LessonNav'
import { LetterSpellings } from './LetterSpellings'
import { MatnPanel } from './MatnPanel'
import { StepCheck } from './StepCheck'
import { SummaryTreeView } from './SummaryTreeView'
import { RuleLegend } from './RuleLegend'

export function LessonView({ lesson }: { lesson: Lesson }) {
  const { locale, t } = useLocale()
  const { isLearned } = useProgress()
  const learned = isLearned(lesson.id)
  const { nextArrow } = navArrows(locale)
  const renderExamples = (examples: LessonExample[], highlight = lesson.focusRules) =>
    examples.map((example) => <AyahExample key={example.verseKey} example={example} highlight={highlight} />)
  // The legend comes before the first colored ayah: above the sections when they hold examples.
  const inSections = lesson.sections.some((section) => section.examples)
  const legend = lesson.focusRules.length > 0 && <RuleLegend rules={lesson.focusRules} />
  // A lesson clip that a section already plays under its own text is shown only there, once.
  const sectionClips = new Set(lesson.sections.map((section) => section.animation))
  const sideClip = lesson.animation && !sectionClips.has(lesson.animation) ? lesson.animation : undefined

  // A stepped lesson starts at its first step every time it is opened.
  const [steps, setSteps] = useState(1)
  const sections = lesson.stepped ? lesson.sections.slice(0, steps) : lesson.sections
  const allShown = sections.length === lesson.sections.length
  const newestStep = useRef<HTMLElement>(null)
  useEffect(() => {
    if (steps === 1) return
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    newestStep.current?.scrollIntoView?.({ behavior: still ? 'auto' : 'smooth' })
  }, [steps])
  const quizHref = `#/lesson/${lesson.id}/quiz`

  return (
    <article className={lesson.stepped ? 'lesson stepped' : 'lesson'}>
      <a href="#/" className="back">
        {t(ui.backToLessons)}
      </a>
      <div className="lesson-title">
        <h2>{t(lesson.title)}</h2>
        {learned && <span className="learned-label">✓ {t(ui.markedAsLearned)}</span>}
      </div>
      {!lesson.reviewed && <p className="notice">{t(ui.notReviewed)}</p>}

      <div className={`lesson-body${sideClip ? '' : ' text-only'}`}>
        <div className="lesson-text">
          <p className="summary">{t(lesson.summary)}</p>
          {inSections && legend}
          {lesson.stepped && (
            <div className="step-progress">
              <progress value={sections.length} max={lesson.sections.length} aria-label={t(ui.stepProgress)} />
            </div>
          )}
          {sections.map((section, i) => (
            <section
              key={i}
              ref={i === sections.length - 1 ? newestStep : undefined}
              className={[lesson.stepped && 'step', section.highlight && 'writing-detail'].filter(Boolean).join(' ') || undefined}
            >
              {section.heading && <h3>{t(section.heading)}</h3>}
              {section.body && <p>{t(section.body)}</p>}
              {section.spellings && <LetterSpellings spellings={section.spellings} />}
              {section.tree && <DecisionTreeWidget tree={section.tree} />}
              {section.summaryTree && <SummaryTreeView tree={section.summaryTree} />}
              {section.link && (
                <a href={section.link.href} className="section-link">
                  {t(section.link.label)} {nextArrow}
                </a>
              )}
              {section.animation && (
                <figure className="card section-animation">
                  <AnimationPlayer key={section.animation} clip={ANIMATIONS[section.animation]} />
                </figure>
              )}
              {section.examples && renderExamples(section.examples, section.highlight)}
              {section.check !== undefined && lesson.quiz?.[section.check]?.kind === 'choice' && (
                <StepCheck question={lesson.quiz[section.check] as QuizChoiceQuestion} />
              )}
            </section>
          ))}
        </div>

        {sideClip && (
          <figure className="card animation">
            <AnimationPlayer key={sideClip} clip={ANIMATIONS[sideClip]} />
          </figure>
        )}
      </div>

      {lesson.examples.length > 0 && <h3>{t(ui.examples)}</h3>}
      {!inSections && legend}
      {renderExamples(lesson.examples)}

      {lesson.mutoon && <MatnPanel refs={lesson.mutoon} />}

      {!lesson.stepped && hasQuiz(lesson) && (
        <a href={quizHref} className="card test-yourself">
          {t(ui.testYourself)} {nextArrow}
        </a>
      )}

      <LessonNav lessonId={lesson.id} />

      {lesson.stepped && (
        <div className="step-next">
          {allShown ? (
            <a href={quizHref}>
              {t(ui.testYourself)} {nextArrow}
            </a>
          ) : (
            <button type="button" onClick={() => setSteps(steps + 1)}>
              {t(ui.stepNext)} ↓
            </button>
          )}
        </div>
      )}
    </article>
  )
}
