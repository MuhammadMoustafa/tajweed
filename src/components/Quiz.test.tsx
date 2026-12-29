import { fireEvent, render, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { getVerseMarkup } from '../data/quran'
import { LocaleProvider } from '../i18n/LocaleProvider'
import { attemptsForLesson } from '../progress'
import type { DrawnQuestion } from '../quiz/draw'
import { CONTEXT_WORDS_AFTER, CONTEXT_WORDS_BEFORE, ruleRunLetters, tapCorrectIndices, verseLetters, verseWordTexts } from '../lessons/quiz'
import { ui } from '../i18n/ui'
import { answerName } from '../tajweed/rules'
import committedPool from '../data/quiz-pool.json'
import type { QuizPool } from '../quiz/pool'
import { askedMarkup, derivedMarks, TANWEEN } from '../tajweed/derived'
import { segmentsToLetters } from '../tajweed/graphemes'
import { parseTajweed } from '../tajweed/parse'
import { Quiz } from './Quiz'

// 112:1 has exactly one qalaqah letter, 'دٌ' (the API tags د; its tanween joins it as one letter).
const questions: DrawnQuestion[] = [
  {
    kind: 'tap',
    prompt: { ar: 'اضغط على حرف القلقلة', en: 'Tap the qalqalah letter' },
    verseKey: '112:1',
    markup: getVerseMarkup('112:1')!,
    rule: 'qalaqah',
  },
  {
    kind: 'choice',
    prompt: { ar: 'اختر ب', en: 'Pick B' },
    options: [
      { ar: 'أ', en: 'A' },
      { ar: 'ب', en: 'B' },
    ],
    correctIndex: 1,
    explanation: { ar: 'لأنها ب', en: 'Because it is B' },
  },
]

// Renders are not auto-cleaned between tests (no `globals: true`), so every query below is scoped
// to this render's own container rather than the shared `screen`.
const renderQuiz = (shown: readonly DrawnQuestion[] = questions, lessonId = 'qalqalah') => {
  const { container } = render(
    <LocaleProvider>
      <Quiz questions={shown} lessonId={lessonId} />
    </LocaleProvider>,
  )
  return { container, screen: within(container) }
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  localStorage.clear()
})

const tapTheQalqalahLetter = (container: HTMLElement) => {
  const span = [...container.querySelectorAll('.tap')].find((el) => el.textContent === 'دٌ')
  if (!span) throw new Error('qalqalah letter span not found')
  fireEvent.click(span)
}

describe('Quiz', () => {
  it('makes every letter its own tap target, not one span per rule run', () => {
    const { container } = renderQuiz()
    const tapSpans = container.querySelectorAll('.quiz-question .tap')
    const letters = segmentsToLetters(parseTajweed(getVerseMarkup('112:1')!).segments)
    const nonSpaceLetters = letters.filter((l) => !l.isSpace)

    expect(tapSpans.length).toBe(nonSpaceLetters.length)
    // 112:1 has only one qalqalah rule run ("د"), so a segment-per-run quiz would render far fewer
    // than this many tap targets.
    expect(tapSpans.length).toBeGreaterThan(3)
  })

  it('tapping a single letter selects only that letter', () => {
    const { container, screen } = renderQuiz()
    tapTheQalqalahLetter(container)

    const pressed = [...container.querySelectorAll('.tap[aria-pressed="true"]')]
    expect(pressed).toHaveLength(1)
    expect(pressed[0].textContent).toBe('دٌ')

    fireEvent.click(screen.getByRole('radio', { name: 'B' }))
    fireEvent.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(screen.getByText('Correct!')).toBeInTheDocument()
  })

  it('flags the unanswered questions instead of checking', () => {
    const { container, screen } = renderQuiz()
    tapTheQalqalahLetter(container)
    fireEvent.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(screen.getByRole('status')).toHaveTextContent('Answer the highlighted questions first (1)')
    expect(screen.queryByText(/Your score/)).toBeNull()
    // Only the unanswered (choice) question is flagged.
    const flagged = container.querySelectorAll('.quiz-question.unanswered')
    expect(flagged).toHaveLength(1)
    expect(flagged[0]).toHaveTextContent('Pick B')
    expect(flagged[0]).toHaveTextContent('Not answered yet')

    fireEvent.click(screen.getByRole('radio', { name: 'B' }))
    fireEvent.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.getByText(/Your score/)).toBeInTheDocument()
  })

  it('scores a fully correct attempt', () => {
    const { container, screen } = renderQuiz()
    tapTheQalqalahLetter(container)
    fireEvent.click(screen.getByRole('radio', { name: 'B' }))
    fireEvent.click(screen.getByRole('button', { name: 'Check answers' }))

    expect(screen.getAllByText(/Correct!/)).toHaveLength(2)
    expect(screen.getByText('Your score: 2 / 2')).toBeInTheDocument()
    // 80% or more passes, which marks the lesson learned and says so.
    expect(container.querySelector('.quiz-passed')).toHaveTextContent('Well done! You passed.')
  })

  it('marks a wrong choice, keeps the correct tap right, and lets the learner retry', () => {
    const { container, screen } = renderQuiz()
    tapTheQalqalahLetter(container)
    fireEvent.click(screen.getByRole('radio', { name: 'A' }))
    fireEvent.click(screen.getByRole('button', { name: 'Check answers' }))

    expect(screen.getByText('Correct!')).toBeInTheDocument()
    expect(screen.getByText(/Not quite\./)).toBeInTheDocument()
    expect(screen.getByText(/Because it is B/)).toBeInTheDocument()
    expect(screen.getByText('Your score: 1 / 2')).toBeInTheDocument()
    expect(container.querySelector('.quiz-passed')).toBeNull()
    // Color is never the only signal: the right answer carries ✓ and the wrong pick ✗.
    expect(container.querySelector('.quiz-option.correct')).toHaveTextContent('✓ B')
    expect(container.querySelector('.quiz-option.wrong')).toHaveTextContent('✗ A')

    fireEvent.click(screen.getByRole('button', { name: 'Test yourself again' }))
    expect(screen.getByRole('button', { name: 'Check answers' })).toBeEnabled()
    expect(screen.queryByText('Your score: 1 / 2')).not.toBeInTheDocument()
  })

  it('asks which rule is at a highlighted part, coloring only it, and scores the pick', () => {
    // 112:3: tapIndex 4 is the first qalqalah dal (see quiz.test.ts).
    const ruleQuestion: DrawnQuestion = {
      kind: 'rule',
      prompt: { ar: 'ما الحكم؟', en: 'Which rule?' },
      verseKey: '112:3',
      markup: getVerseMarkup('112:3')!,
      letters: [4],
      rule: 'qalaqah',
      options: ['madda_normal', 'qalaqah'],
      correctIndex: 1,
    }
    const { container, screen } = renderQuiz([ruleQuestion])
    const target = container.querySelectorAll('.quiz-target')
    expect(target).toHaveLength(1)
    expect(target[0].textContent).toBe('دۡ')
    expect(target[0]).toHaveStyle({ color: 'var(--tj-quiz-target)' })
    // Named for screen readers too, with its word: 112:3's first dal ends word 2.
    expect(container.querySelector('.sr-only [lang="ar"]')?.textContent).toBe('دۡ')
    expect(container.querySelector('.sr-only')).toHaveTextContent('(word 2)')
    // A short ayah shows whole, named, with nothing to expand.
    expect(container.querySelector('.quran')?.textContent).not.toContain('…')
    expect(container.querySelector('.quran .ayah-number')).not.toBeNull()
    expect(container.querySelector('.verse-key')).toHaveTextContent('Al-Ikhlas (112), ayah 3')
    expect(container.querySelector('.verse-toggle')).toBeNull()
    // No rule colors: the highlight must not give the answer away.
    expect(container.querySelectorAll('.quran span[title]')).toHaveLength(0)

    fireEvent.click(screen.getByRole('radio', { name: 'Qalqalah (echo)' }))
    fireEvent.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(screen.getByText('Your score: 1 / 1')).toBeInTheDocument()
  })

  it.each([
    ['en', 'Show the full ayah', 'Show only this part', 'Al-Baqarah (2), ayah 60'],
    ['ar', 'عرض الآية كاملة', 'عرض الموضع فقط', 'سورة البقرة (٢)، الآية ٦٠'],
  ])('shows the whole rule span with a few words around it in a long ayah, and the rest on request (%s)', (locale, show, hide, ref) => {
    localStorage.setItem('tajweed.locale', locale)
    const markup = getVerseMarkup('2:60')!
    const whole = verseLetters(markup)
    // The ikhfa span over two words: a letter with tanween, its alif and the letter that causes it.
    const span = ruleRunLetters(markup, 'ikhafa').runs.find((run) =>
      whole.slice(whole.findIndex((l) => l.tapIndex === run[0]), whole.findIndex((l) => l.tapIndex === run.at(-1))).some((l) => l.isSpace) &&
      TANWEEN.test(whole.find((l) => l.tapIndex === run[0])!.text),
    )!
    expect(span).toHaveLength(3)
    const { container, screen } = renderQuiz([
      {
        kind: 'rule',
        prompt: ui.quizRulePrompt,
        verseKey: '2:60',
        markup,
        letters: span,
        rule: 'ikhafa',
        options: ['ikhafa', 'iqlab'],
        correctIndex: 0,
      },
    ])
    const quran = () => container.querySelector('.quran')!
    expect(quran()).toHaveAttribute('lang', 'ar')
    expect(quran()).toHaveAttribute('dir', 'rtl')
    const text = span.map((i) => whole.find((l) => l.tapIndex === i)!.text)
    const target = `${text[0]}${text[1]} ${text[2]}`
    expect(container.querySelector('.quiz-target')?.textContent).toBe(target)
    const shown = quran().textContent!
    expect(shown.startsWith('… ')).toBe(true)
    expect(shown.endsWith(' …')).toBe(true)
    // The two words of the span, and the context limits around them.
    expect(shown.slice(2, -2).split(' ')).toHaveLength(CONTEXT_WORDS_BEFORE + 2 + CONTEXT_WORDS_AFTER)
    expect(quran().querySelector('.ayah-number')).toBeNull()
    expect(container.querySelector('.verse-key')).toHaveTextContent(ref)

    const toggle = screen.getByRole('button', { name: show })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(toggle)
    expect(quran().textContent).toContain(whole.map((l) => l.text).join(''))
    expect(quran().textContent).not.toContain('…')
    expect(quran().querySelector('.ayah-number')).not.toBeNull()
    expect(container.querySelector('.quiz-target')?.textContent).toBe(target)
    fireEvent.click(screen.getByRole('button', { name: hide }))
    expect(quran().textContent).toBe(shown)
  })

  it('records an attempt, tagged with the rule each generated question tested, once Check passes', () => {
    const { container, screen } = renderQuiz(questions, 'qalqalah')
    expect(attemptsForLesson('qalqalah')).toHaveLength(0)

    tapTheQalqalahLetter(container)
    fireEvent.click(screen.getByRole('radio', { name: 'B' }))
    fireEvent.click(screen.getByRole('button', { name: 'Check answers' }))

    const attempts = attemptsForLesson('qalqalah')
    expect(attempts).toHaveLength(1)
    expect(attempts[0].score).toEqual({ correct: 2, total: 2 })
    // The tap question tested qalaqah; the authored choice question carries no rule.
    expect(attempts[0].results).toEqual([
      { rule: 'qalaqah', correct: true },
      { correct: true },
    ])
  })

  it('does not record an attempt for an unanswered Check press', () => {
    const { container, screen } = renderQuiz(questions, 'qalqalah')
    tapTheQalqalahLetter(container)
    fireEvent.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(attemptsForLesson('qalqalah')).toHaveLength(0)
  })
})

describe('Quiz feedback for a tap question', () => {
  // 112:3: its two qalqalah letters are in its second and fourth words; its first letter is no
  // qalqalah, so a tap there is a wrong pick.
  const tapQuestion: DrawnQuestion = {
    kind: 'tap',
    prompt: { ar: 'اضغط على حرف القلقلة', en: 'Tap the qalqalah letters' },
    verseKey: '112:3',
    markup: getVerseMarkup('112:3')!,
    rule: 'qalaqah',
  }
  const renderTap = () =>
    render(
      <LocaleProvider>
        <Quiz questions={[tapQuestion]} lessonId="qalqalah" />
      </LocaleProvider>,
    )

  it('separates found, missed and wrong letters into groups, each word once, in verse order', () => {
    const { container } = renderTap()
    const [found] = tapCorrectIndices(tapQuestion.markup, 'qalaqah')
    const taps = container.querySelectorAll('.tap')
    fireEvent.click(taps[found])
    fireEvent.click(taps[0])
    fireEvent.click(within(container).getByRole('button', { name: 'Check answers' }))

    expect(container.querySelector('.quiz-feedback')).toHaveTextContent('Not correct: you found 1 of 2, and chose 1 extra letter.')
    const words = verseWordTexts(tapQuestion.markup)
    const groups = [...container.querySelectorAll('.quiz-group')]
    expect(groups.map((g) => g.querySelector('.quiz-group-label')!.textContent)).toEqual([
      '✓ found (1)',
      '! missed (1)',
      '✗ does not have the rule (1)',
    ])
    // Each group holds only its own word, and colors only its own letters.
    expect(groups.map((g) => g.querySelector('.quran')!.textContent)).toEqual([words[1], words[3], words[0]])
    const colored = groups.map((g) => [...g.querySelectorAll('.quran span span')])
    expect(colored.map((spans) => spans.map((s) => s.textContent))).toEqual([['دۡ'], ['دۡ'], [verseLetters(tapQuestion.markup)[0].text]])
    expect(colored[0][0]).toHaveStyle({ color: 'var(--tj-quiz-correct)' })
    expect(colored[1][0]).toHaveStyle({ color: 'var(--tj-quiz-missed)' })
    expect(colored[2][0]).toHaveStyle({ color: 'var(--tj-quiz-wrong)' })
    // Color is never the only cue: each group's letters are also named for screen readers.
    expect(groups[1].querySelector('.sr-only')).toHaveTextContent('missed: دۡ')
  })

  it('shows only the found group, and "Correct!", when every correct letter is found and nothing else tapped', () => {
    const { container } = renderTap()
    for (const index of tapCorrectIndices(tapQuestion.markup, 'qalaqah')) fireEvent.click(container.querySelectorAll('.tap')[index])
    fireEvent.click(within(container).getByRole('button', { name: 'Check answers' }))

    expect(container.querySelector('.quiz-feedback')).toHaveTextContent('Correct!')
    const groups = [...container.querySelectorAll('.quiz-group')]
    expect(groups).toHaveLength(1)
    expect(groups[0].querySelector('.quiz-group-label')).toHaveTextContent('✓ found (2)')
    expect(groups[0].querySelector('.quran')!.textContent).toBe('يَلِدۡ يُولَدۡ')
  })
})

describe('madd "which rule?" answers', () => {
  it.each(['en', 'ar'] as const)('names muttasil, munfasil and silah kubra apart (%s)', (locale) => {
    localStorage.setItem('tajweed.locale', locale)
    const options = ['madd_muttasil', 'madd_munfasil', 'silah_kubra'] as const
    const { screen } = renderQuiz([
      {
        kind: 'rule',
        prompt: ui.quizRulePrompt,
        verseKey: '104:3',
        markup: getVerseMarkup('104:3')!,
        rule: 'madda_obligatory',
        letters: ruleRunLetters(getVerseMarkup('104:3')!, 'madda_obligatory').runs[0],
        options: [...options],
        correctIndex: 2,
      },
    ])
    for (const id of options) expect(screen.getByRole('radio', { name: answerName(id)[locale] })).toBeInTheDocument()
  })
})

describe('izhar across the ayah boundary', () => {
  const pool = (committedPool as QuizPool).verses
  const key = (committedPool as QuizPool).rules.izhar!.find(
    (k) => askedMarkup('izhar', k, pool[k], (next) => pool[next]) !== pool[k],
  )!
  const markup = askedMarkup('izhar', key, pool[key], (next) => pool[next])
  const marks = derivedMarks(markup, 'izhar')!
  const question: DrawnQuestion = { kind: 'tap', prompt: ui.quizIzharPrompt, verseKey: key, markup, marks, rule: 'izhar' }

  it('shows the ayah number before the next ayah’s words, all tappable, and says what they are', () => {
    const { container } = renderQuiz([question], 'izhar')
    const verse = container.querySelector('.quran')!
    expect(verse.getAttribute('lang')).toBe('ar')
    expect(verse.getAttribute('dir')).toBe('rtl')
    const { segments, ayahNumber, nextStart } = parseTajweed(markup)
    const text = segments.map((s) => s.text).join('')
    const number = verse.querySelector('.ayah-number')!
    expect(number.textContent).toBe(ayahNumber)
    const taps = [...verse.querySelectorAll('.tap')]
    const after = taps.filter((el) => number.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect(after.map((el) => el.textContent).join('')).toBe(text.slice(nextStart).replaceAll(' ', ''))
    expect(taps).toHaveLength(segmentsToLetters(segments).filter((l) => !l.isSpace).length)
    expect(verse.textContent!.endsWith(' …')).toBe(true)
    expect(container.querySelector('.quiz-read-on')!.textContent).toBe(ui.quizReadOn.en)
  })

  it('passes with the noon and tanween letters alone, and groups them after checking', () => {
    const { container, screen } = renderQuiz([question], 'izhar')
    const correct = tapCorrectIndices(markup, 'izhar', marks)
    const taps = [...container.querySelectorAll('.quran .tap')]
    for (const i of correct) fireEvent.click(taps[i])
    fireEvent.click(screen.getByRole('button', { name: ui.checkAnswers.en }))
    expect(correct).toHaveLength(marks.length)
    expect(container.querySelector('.quiz-group-label.correct')).not.toBeNull()
  })
})
