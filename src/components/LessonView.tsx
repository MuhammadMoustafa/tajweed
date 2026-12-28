import { ANIMATIONS } from '../animations'
import { AnimationPlayer } from '../animations/player/AnimationPlayer'
import { navArrows } from '../i18n/bilingual'
import { useLocale } from '../i18n/LocaleProvider'
import { ui } from '../i18n/ui'
import type { Lesson, LessonExample } from '../lessons/types'
import { useProgress } from '../progress'
import { hasQuiz } from '../lessons/quiz'
import { AyahExample } from './AyahExample'
import { LessonNav } from './LessonNav'
import { MatnPanel } from './MatnPanel'
import { RuleLegend } from './RuleLegend'

export function LessonView({ lesson }: { lesson: Lesson }) {
  const { locale, t } = useLocale()
  const { isLearned, toggle } = useProgress()
  const learned = isLearned(lesson.id)
  const { nextArrow } = navArrows(locale)
  const renderExamples = (examples: LessonExample[]) =>
    examples.map((example) => <AyahExample key={example.verseKey} example={example} highlight={lesson.focusRules} />)
  // The legend comes before the first colored ayah: above the sections when they hold examples.
  const inSections = lesson.sections.some((section) => section.examples)
  const legend = lesson.focusRules.length > 0 && <RuleLegend rules={lesson.focusRules} />
  // A lesson clip that a section already plays under its own text is shown only there, once.
  const sectionClips = new Set(lesson.sections.map((section) => section.animation))
  const sideClip = lesson.animation && !sectionClips.has(lesson.animation) ? lesson.animation : undefined

  return (
    <article className="lesson">
      <a href="#/" className="back">
        {t(ui.backToLessons)}
      </a>
      <h2>{t(lesson.title)}</h2>
      {!lesson.reviewed && <p className="notice">{t(ui.notReviewed)}</p>}

      <button
        type="button"
        className={`learned-toggle${learned ? ' is-learned' : ''}`}
        aria-pressed={learned}
        onClick={() => toggle(lesson.id)}
      >
        {learned ? `✓ ${t(ui.markedAsLearned)}` : t(ui.markAsLearned)}
      </button>

      <div className={`lesson-body${sideClip ? '' : ' text-only'}`}>
        <div className="lesson-text">
          <p className="summary">{t(lesson.summary)}</p>
          {inSections && legend}
          {lesson.sections.map((section, i) => (
            <section key={i}>
              {section.heading && <h3>{t(section.heading)}</h3>}
              <p>{t(section.body)}</p>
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
              {section.examples && renderExamples(section.examples)}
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

      {hasQuiz(lesson) && (
        <a href={`#/lesson/${lesson.id}/quiz`} className="card test-yourself">
          {t(ui.testYourself)} {nextArrow}
        </a>
      )}

      <LessonNav lessonId={lesson.id} />
    </article>
  )
}
