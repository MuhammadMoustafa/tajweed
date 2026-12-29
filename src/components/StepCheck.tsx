import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import { useLocale } from '../i18n/LocaleProvider'
import { ui } from '../i18n/ui'
import type { QuizChoiceQuestion } from '../lessons/types'
import { WordedText } from './WordedText'

/** How long a right answer stays on screen before the check folds away: time to read "well done". */
const DONE_MS = 900
/** How long the folding takes; none with reduced motion. */
const FOLD_S = 0.6

/**
 * A check under a step of a stepped lesson: one of the lesson's choice questions, answered as often
 * as needed, gone once answered right. It records nothing: only the quiz marks a lesson learned.
 */
export function StepCheck({ question }: { question: QuizChoiceQuestion }) {
  const { t } = useLocale()
  const reduced = useReducedMotion()
  const [picked, setPicked] = useState<number>()
  const [done, setDone] = useState(false)
  const right = picked === question.correctIndex

  useEffect(() => {
    if (!right) return
    const timer = setTimeout(() => setDone(true), DONE_MS)
    return () => clearTimeout(timer)
  }, [right])

  return (
    <AnimatePresence initial={false}>
      {!done && (
        <motion.div className="step-check-fold" exit={{ height: 0, opacity: 0 }} transition={{ duration: reduced ? 0 : FOLD_S }}>
          <div className="step-check">
            <strong>
              {t(ui.stepCheck)} <WordedText text={t(question.prompt)} />
            </strong>
            <div className="step-check-options">
              {question.options.map((option, i) => (
                <button
                  key={i}
                  type="button"
                  aria-pressed={picked === i}
                  className={picked !== i ? undefined : right ? 'right' : 'wrong'}
                  onClick={() => setPicked(i)}
                >
                  {t(option)}
                </button>
              ))}
            </div>
            <p role="status">{picked === undefined ? '' : right ? `✓ ${t(ui.stepRight)}` : `✗ ${t(ui.stepWrong)}`}</p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
