import { useMemo, useRef, useState, type ReactNode } from 'react'
import type { Bilingual } from '../i18n/bilingual'
import { useLocale } from '../i18n/LocaleProvider'
import { tapVerdict, ui } from '../i18n/ui'
import { navArrows } from '../i18n/bilingual'
import { adjacentLessons } from '../lessons'
import {
  contextWindow,
  isChoiceAnswerCorrect,
  isTapAnswerCorrect,
  scoreQuiz,
  tapCorrectIndices,
  verseLetters,
  type SegmentState,
} from '../lessons/quiz'
import { correctToPass, passesQuiz, useProgress, recordQuizAttempt, type QuestionResult } from '../progress'
import type { DrawnQuestion, DrawnRuleQuestion, DrawnTapQuestion } from '../quiz/draw'
import { answerName, type RuleId } from '../tajweed/rules'
import { VerseRef } from './AyahExample'
import { TajweedText } from './TajweedText'
import { parseTajweed } from '../tajweed/parse'
import { WordedText } from './WordedText'

type Answer = { kind: 'tap'; selected: Set<number> } | { kind: 'choice'; index?: number }

const initialAnswer = (question: DrawnQuestion): Answer =>
  question.kind === 'tap' ? { kind: 'tap', selected: new Set() } : { kind: 'choice' }

const isAnswered = (answer: Answer): boolean => (answer.kind === 'tap' ? answer.selected.size > 0 : answer.index !== undefined)

/** A question's outcome given its current answer, whether or not Check has been pressed yet. */
const evaluate = (question: DrawnQuestion, answer: Answer): boolean => {
  if (question.kind === 'tap' && answer.kind === 'tap')
    return isTapAnswerCorrect(answer.selected, tapCorrectIndices(question.markup, question.rule, question.marks))
  if (question.kind !== 'tap' && answer.kind === 'choice') return isChoiceAnswerCorrect(question, answer.index)
  return false
}

/** The rule a question tested, for recording an attempt (src/progress.ts): a generated "tap" or
 *  "which rule?" question always has one; an authored multiple-choice question never does. */
const ruleOf = (question: DrawnQuestion): RuleId | undefined => (question.kind === 'choice' ? undefined : question.rule)

/**
 * One quiz attempt (see src/quiz/draw.ts): tap-the-letters, "which rule is at the highlighted
 * part?" and bilingual multiple choice. Checking a fully answered attempt records it for
 * `lessonId` (src/progress.ts) so the progress page and home cards can reflect it.
 * `outcome` replaces a lesson's result (LessonResult) under the score, from each question's result.
 * `onNewQuestions` draws another attempt; without it the same questions are asked again.
 */
export function Quiz({
  questions,
  lessonId,
  outcome,
  onNewQuestions,
}: {
  questions: readonly DrawnQuestion[]
  lessonId: string
  outcome?: (results: readonly boolean[]) => ReactNode
  onNewQuestions?: () => void
}) {
  const { t, n } = useLocale()
  const [answers, setAnswers] = useState<Answer[]>(() => questions.map(initialAnswer))
  const [checked, setChecked] = useState(false)
  // Set when Check is pressed with questions still unanswered: those questions are flagged (until
  // answered) and the first is scrolled into view, so the press always says what's missing.
  const [showMissing, setShowMissing] = useState(false)
  const cards = useRef<(HTMLDivElement | null)[]>([])
  const missing = showMissing && !checked ? answers.filter((answer) => !isAnswered(answer)).length : 0

  const results = useMemo(() => {
    if (!checked) return undefined
    return questions.map((question, i) => evaluate(question, answers[i]))
  }, [checked, questions, answers])

  const score = results && scoreQuiz(results)

  const toggleTap = (questionIndex: number, segmentIndex: number) => {
    if (checked) return
    setAnswers((prev) =>
      prev.map((answer, i) => {
        if (i !== questionIndex || answer.kind !== 'tap') return answer
        const selected = new Set(answer.selected)
        if (selected.has(segmentIndex)) selected.delete(segmentIndex)
        else selected.add(segmentIndex)
        return { kind: 'tap', selected }
      }),
    )
  }

  const chooseOption = (questionIndex: number, optionIndex: number) => {
    if (checked) return
    setAnswers((prev) => prev.map((answer, i) => (i === questionIndex ? { kind: 'choice', index: optionIndex } : answer)))
  }

  const reset = () => {
    setAnswers(questions.map(initialAnswer))
    setChecked(false)
    setShowMissing(false)
  }

  const check = () => {
    const firstMissing = answers.findIndex((answer) => !isAnswered(answer))
    if (firstMissing === -1) {
      setChecked(true)
      const results: QuestionResult[] = questions.map((question, i) => ({
        rule: ruleOf(question),
        correct: evaluate(question, answers[i]),
      }))
      recordQuizAttempt(lessonId, results)
      return
    }
    setShowMissing(true)
    cards.current[firstMissing]?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
  }

  return (
    <section className="quiz" aria-label={t(ui.quizTitle)}>
      <h3>{t(ui.quizTitle)}</h3>
      {questions.map((question, i) => {
        const answer = answers[i]
        const isCorrect = results?.[i]
        const isMissing = missing > 0 && !isAnswered(answer)
        return (
          <div
            className={`card quiz-question${isMissing ? ' unanswered' : ''}`}
            key={i}
            data-kind={question.kind}
            data-verse={question.kind === 'choice' ? undefined : question.verseKey}
            ref={(el) => {
              cards.current[i] = el
            }}
          >
            <p className="quiz-prompt">
              <WordedText text={t(question.prompt)} />
            </p>
            {isMissing && <p className="quiz-missing">{t(ui.notAnsweredYet)}</p>}
            {question.kind === 'tap' && answer.kind === 'tap' && (
              <TapQuestion question={question} selected={answer.selected} checked={checked} onToggle={(seg) => toggleTap(i, seg)} />
            )}
            {question.kind === 'rule' && <RuleQuestionVerse question={question} />}
            {question.kind !== 'tap' && answer.kind === 'choice' && (
              <ChoiceQuestion
                options={question.kind === 'rule' ? question.options.map(answerName) : question.options}
                correctIndex={question.correctIndex}
                selectedIndex={answer.index}
                checked={checked}
                onChoose={(opt) => chooseOption(i, opt)}
              />
            )}
            {checked && question.kind !== 'tap' && (
              <p className={`quiz-feedback ${isCorrect ? 'correct' : 'wrong'}`}>
                {isCorrect ? t(ui.quizCorrect) : t(ui.quizIncorrect)}
                {question.kind === 'choice' && question.explanation && (
                  <>
                    {' '}
                    <WordedText text={t(question.explanation)} />
                  </>
                )}
              </p>
            )}
          </div>
        )
      })}
      <div className="quiz-actions">
        {!checked ? (
          <>
            <button type="button" onClick={check}>
              {t(ui.checkAnswers)}
            </button>
            {missing > 0 && (
              <p className="quiz-feedback wrong" role="status">
                {t(ui.answerAllFirst)} ({n(missing)})
              </p>
            )}
          </>
        ) : (
          <>
            <p className="quiz-score">
              {t(ui.yourScore)}: {n(score!.correct)} / {n(score!.total)}
            </p>
            {outcome ? outcome(results!) : <LessonResult lessonId={lessonId} score={score!} />}
            <button type="button" className="quiz-again" onClick={onNewQuestions ?? reset}>
              {t(onNewQuestions ? ui.testNewQuestions : ui.testAgain)}
            </button>
          </>
        )}
      </div>
    </section>
  )
}

/** Under a lesson quiz's score: on to the next lesson after a pass; else what passing takes. */
function LessonResult({ lessonId, score }: { lessonId: string; score: { correct: number; total: number } }) {
  const { locale, t, n } = useLocale()
  const { isLearned } = useProgress()
  const { next } = adjacentLessons(lessonId)
  if (passesQuiz(score))
    return (
      <>
        <p className="quiz-passed">✓ {t(ui.quizPassed)}</p>
        {next && (
          <a className="quiz-next" href={`#/lesson/${next.id}`}>
            {t(ui.nextLesson)} {navArrows(locale).nextArrow}
          </a>
        )}
      </>
    )
  return (
    <>
      {!isLearned(lessonId) && (
        <p className="quiz-needed">
          {t(ui.quizNeeded).replace('{needed}', n(correctToPass(score.total))).replace('{total}', n(score.total))}
        </p>
      )}
      <a className="section-link" href={`#/lesson/${lessonId}`}>
        {t(ui.backToLesson)}
      </a>
    </>
  )
}

/**
 * The verse of a "which rule?" question with the rule's letters highlighted: only the words around
 * them, until the reader asks for the full ayah. The highlighted letters and their word are also
 * named for screen readers, which don't hear color.
 */
function RuleQuestionVerse({ question }: { question: DrawnRuleQuestion }) {
  const { t, n } = useLocale()
  const [full, setFull] = useState(false)
  const letters = verseLetters(question.markup, question.marks)
  const around = contextWindow(letters, question.letters)
  const cut = around.start > 0 || around.end < letters.length
  const from = letters.findIndex((l) => l.tapIndex === question.letters[0])
  const to = letters.findIndex((l) => l.tapIndex === question.letters.at(-1))
  const word = letters.slice(0, from).filter((l) => l.isSpace).length + 1
  return (
    <div className="quiz-verse">
      <TajweedText
        markup={question.markup}
        marks={question.marks}
        target={question.letters}
        excerpt={full ? undefined : around}
      />
      <ReadOnNote markup={question.markup} />
      <p className="sr-only">
        {t(ui.highlightedPart)}:{' '}
        <span lang="ar">
          {letters.slice(from, to + 1).map((l) => l.text).join('')}
        </span>{' '}
        ({t(ui.wordNumber)} {n(word)})
      </p>
      <div className="quiz-verse-footer">
        <VerseRef verseKey={question.verseKey} />
        {cut && (
          <button type="button" className="verse-toggle" aria-expanded={full} onClick={() => setFull(!full)}>
            {t(full ? ui.showExcerpt : ui.showFullAyah)}
          </button>
        )}
      </div>
    </div>
  )
}

/** Says that the words after the ayah number are the next ayah's, when the verse runs on. */
function ReadOnNote({ markup }: { markup: string }) {
  const { t } = useLocale()
  return parseTajweed(markup).nextStart === undefined ? null : <p className="quiz-read-on">{t(ui.quizReadOn)}</p>
}

function TapQuestion({
  question,
  selected,
  checked,
  onToggle,
}: {
  question: DrawnTapQuestion
  selected: ReadonlySet<number>
  checked: boolean
  onToggle: (segmentIndex: number) => void
}) {
  const { t, n, locale } = useLocale()
  const { markup } = question
  const letters = verseLetters(markup, question.marks)
  const correct = tapCorrectIndices(markup, question.rule, question.marks)
  // Each tapped or correct letter's index, in verse order: the three groups after Check.
  const indexes = letters.flatMap((l) => (l.tapIndex === undefined ? [] : [l.tapIndex]))
  const found = indexes.filter((i) => correct.includes(i) && selected.has(i))
  const missed = indexes.filter((i) => correct.includes(i) && !selected.has(i))
  const extra = indexes.filter((i) => !correct.includes(i) && selected.has(i))
  const groups = [
    { state: 'correct', mark: '✓', label: ui.foundLetters, marked: found },
    { state: 'missed', mark: '!', label: ui.missedLetters, marked: missed },
    { state: 'wrong', mark: '✗', label: ui.wrongLetters, marked: extra },
  ] as const
  const verdict = tapVerdict(locale, { found: found.length, total: correct.length, extra: extra.length })
  const isCorrect = missed.length === 0 && extra.length === 0

  const stateOf = (index: number): SegmentState | undefined => {
    if (!checked) return selected.has(index) ? 'selected' : undefined
    if (correct.includes(index)) return selected.has(index) ? 'correct' : 'missed'
    return selected.has(index) ? 'wrong' : undefined
  }

  return (
    <div>
      <TajweedText markup={markup} marks={question.marks} interactive={{ selected, onToggle, stateOf }} />
      <ReadOnNote markup={markup} />
      {checked && (
        <>
          <p className={`quiz-feedback ${isCorrect ? 'correct' : 'wrong'}`}>{verdict}</p>
          <div className="quiz-answer-words">
            {groups
              .filter((g) => g.marked.length > 0)
              .map((g) => (
                <div key={g.state} className="quiz-group">
                  {/* The mark and the label say which group it is; the color only repeats it. */}
                  <p className={`quiz-group-label ${g.state}`}>
                    <span aria-hidden="true">{g.mark} </span>
                    {t(g.label)} ({n(g.marked.length)})
                  </p>
                  <TajweedText markup={markup} marks={question.marks} answerWords={{ state: g.state, marked: g.marked }} />
                  {/* The bare letters of the group, for screen readers. */}
                  <p className="sr-only">
                    {t(g.label)}: {letters.filter((l) => l.tapIndex !== undefined && g.marked.includes(l.tapIndex)).map((l) => l.text).join('، ')}
                  </p>
                </div>
              ))}
          </div>
        </>
      )}
    </div>
  )
}

function ChoiceQuestion({
  options,
  correctIndex,
  selectedIndex,
  checked,
  onChoose,
}: {
  options: readonly Bilingual[]
  correctIndex: number
  selectedIndex: number | undefined
  checked: boolean
  onChoose: (optionIndex: number) => void
}) {
  const { t } = useLocale()
  return (
    <div className="quiz-options" role="radiogroup">
      {options.map((option, i) => {
        const isSelected = selectedIndex === i
        const isRightAnswer = checked && i === correctIndex
        const isWrongPick = checked && isSelected && i !== correctIndex
        const className = ['quiz-option', isSelected && 'selected', isRightAnswer && 'correct', isWrongPick && 'wrong']
          .filter(Boolean)
          .join(' ')
        return (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={isSelected}
            className={className}
            disabled={checked}
            onClick={() => onChoose(i)}
          >
            {/* After checking, a mark beside the color: ✓ the right answer, ✗ a wrong pick. */}
            {isRightAnswer && <span className="quiz-mark">✓ </span>}
            {isWrongPick && <span className="quiz-mark">✗ </span>}
            {t(option)}
          </button>
        )
      })}
    </div>
  )
}
