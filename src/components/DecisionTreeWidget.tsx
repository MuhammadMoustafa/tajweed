import { Fragment, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { surahName } from '../data/quran'
import { navArrows, type Bilingual } from '../i18n/bilingual'
import { useLocale } from '../i18n/LocaleProvider'
import { formatTemplate, ui } from '../i18n/ui'
import { findLesson } from '../lessons'
import { labelParts, termOf, treeLeaves } from '../lessons/tree'
import type { DecisionTree, TreeOutcome, TreeQuestion } from '../lessons/types'

const OUTCOMES: Record<TreeOutcome, Bilingual> = {
  tafkheem: ui.weightTafkheem,
  tarqeeq: ui.weightTarqeeq,
  either: ui.weightEither,
}
const TABS = ['summary', 'quiz'] as const
type Tab = (typeof TABS)[number]
const TAB_LABELS: Record<Tab, Bilingual> = { summary: ui.treeSummary, quiz: ui.treeQuiz }

type OpenTerm = (term: string, opener: HTMLElement) => void

/** A tree label: its references as surah and ayah, its terms as buttons opening their sheet. */
function Label({ tree, label, onTerm }: { tree: DecisionTree; label: Bilingual; onTerm: OpenTerm }) {
  const { locale, t } = useLocale()
  return labelParts(t(label)).map((part, i) => {
    if ('word' in part) {
      return (
        <button key={i} type="button" className="term" aria-haspopup="dialog" onClick={(e) => onTerm(termOf(tree, locale, part.word), e.currentTarget)}>
          {part.word}
        </button>
      )
    }
    if ('ref' in part) {
      const [surah, ayah] = part.ref.split(':').map(Number)
      return <Fragment key={i}>{formatTemplate(locale, ui.shortRef, { surah: t(surahName(surah)), ayah })}</Fragment>
    }
    return <Fragment key={i}>{part.text}</Fragment>
  })
}

/** Each main case: what makes the ra heavy and what light in two columns, then the either-way ones. */
function Summary({ tree, onTerm }: { tree: DecisionTree; onTerm: OpenTerm }) {
  const { locale, t } = useLocale()
  const { nextArrow } = navArrows(locale)
  return tree.root.branches.map((main, i) => {
    const leaves = treeLeaves(main.then)
    const cases = (outcome: TreeOutcome) =>
      leaves
        .filter((leaf) => leaf.outcome === outcome)
        .map((leaf, j) => (
          <li key={j}>
            {leaf.path.map((branch, k) => (
              <Fragment key={k}>
                {k > 0 && ` ${nextArrow} `}
                <Label tree={tree} label={branch.label} onTerm={onTerm} />
              </Fragment>
            ))}
          </li>
        ))
    const either = cases('either')
    return (
      <div key={i} className="tree-case">
        <h4>{t(main.heading)}</h4>
        <div className="tree-columns">
          {(['tafkheem', 'tarqeeq'] as const).map((outcome) => (
            <div key={outcome} className={`tree-column ${outcome}`}>
              <strong>{t(OUTCOMES[outcome])}</strong>
              <ul>{cases(outcome)}</ul>
            </div>
          ))}
        </div>
        {either.length > 0 && (
          <div className="tree-column either">
            <strong>{t(OUTCOMES.either)}</strong>
            <ul>{either}</ul>
          </div>
        )}
      </div>
    )
  })
}

/** Walks the tree one choice at a time, then asks for the outcome of the case reached. */
function Walk({ tree, onTerm }: { tree: DecisionTree; onTerm: OpenTerm }) {
  const { locale, t } = useLocale()
  const id = useId()
  const [path, setPath] = useState<number[]>([])
  const [answer, setAnswer] = useState<TreeOutcome>()
  const current = useRef<HTMLParagraphElement>(null)
  // The button pressed goes away with its question, so focus moves on to the next one.
  const moved = useRef(false)
  useEffect(() => {
    if (moved.current) current.current?.focus()
  }, [path])

  const go = (next: number[]) => {
    moved.current = true
    setAnswer(undefined)
    setPath(next)
  }

  const taken: { question: Bilingual; label: Bilingual }[] = []
  let node: DecisionTree['root'] | TreeQuestion | TreeOutcome = tree.root
  for (const i of path) {
    const { question, branches }: TreeQuestion = node as TreeQuestion
    taken.push({ question, label: branches[i].label })
    node = branches[i].then
  }

  return (
    <div className="tree-walk">
      {taken.map((step, i) => (
        <p key={i} className="tree-node taken">
          {t(step.question)} — <Label tree={tree} label={step.label} onTerm={onTerm} />
        </p>
      ))}
      <p className="tree-node current" ref={current} tabIndex={-1}>
        {t(typeof node === 'string' ? ui.treeWhichRule : node.question)}
      </p>
      {typeof node === 'string' ? (
        <>
          <div className="tree-options">
            {(Object.keys(OUTCOMES) as TreeOutcome[]).map((outcome) => (
              <button
                key={outcome}
                type="button"
                className={`tree-answer ${outcome}`}
                aria-pressed={answer === outcome}
                onClick={() => setAnswer(outcome)}
              >
                {t(OUTCOMES[outcome])}
              </button>
            ))}
          </div>
          <p role="status" className="tree-node">
            {answer === undefined
              ? t(ui.treeChoose)
              : answer === node
                ? `✓ ${t(ui.treeRight)}`
                : `✗ ${formatTemplate(locale, ui.treeWrong, { answer: t(OUTCOMES[node]) })}`}
          </p>
          <button type="button" className="tree-restart" onClick={() => go([])}>
            ↻ {t(ui.treeRestart)}
          </button>
        </>
      ) : (
        <div className="tree-options">
          {node.branches.map((branch, i) => (
            // The choosing button covers the whole option, beside the term buttons in its text
            // rather than around them (a button may not hold another).
            <div key={`${path.join()}-${i}`} className="tree-option">
              <button type="button" className="tree-choose" aria-labelledby={`${id}-${i}`} onClick={() => go([...path, i])} />
              <span id={`${id}-${i}`}>
                <Label tree={tree} label={branch.label} onTerm={onTerm} />
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** The bottom sheet of a term: its letters and a link to the lesson on them. Escape closes it. */
function TermSheet({ tree, term, onClose }: { tree: DecisionTree; term: string; onClose: () => void }) {
  const { locale, t } = useLocale()
  const titleId = useId()
  const close = useRef<HTMLButtonElement>(null)
  const { name, letters, lessonId } = tree.terms[term]
  const lesson = findLesson(lessonId)!
  useEffect(() => close.current?.focus(), [term])
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="term-sheet" role="dialog" aria-labelledby={titleId}>
      <strong id={titleId}>{t(name)}</strong>
      <p lang="ar" dir="rtl">
        {letters}
      </p>
      <a href={`#/lesson/${lessonId}`}>
        {formatTemplate(locale, ui.goToLesson, { title: t(lesson.title) })} {navArrows(locale).nextArrow}
      </a>
      <button ref={close} type="button" onClick={onClose}>
        {t(ui.closeSheet)}
      </button>
    </div>
  )
}

/** A lesson's decision tree: a summary of its cases, or a walk through them as a self-test. */
export function DecisionTreeWidget({ tree }: { tree: DecisionTree }) {
  const { t } = useLocale()
  const id = useId()
  const [tab, setTab] = useState<Tab>('summary')
  const [sheet, setSheet] = useState<{ term: string; opener: HTMLElement }>()
  const openTerm: OpenTerm = (term, opener) => setSheet({ term, opener })
  const closeSheet = () => {
    sheet?.opener.focus()
    setSheet(undefined)
  }
  const select = (next: Tab) => {
    setTab(next)
    setSheet(undefined)
  }

  // Two tabs, so either arrow goes to the other one (ARIA tabs pattern).
  const onArrow = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const other = TABS[1 - TABS.indexOf(tab)]
    select(other)
    document.getElementById(`${id}-${other}`)?.focus()
  }

  return (
    <div className="tree">
      <div className="tree-tabs" role="tablist" onKeyDown={onArrow}>
        {TABS.map((name) => (
          <button
            key={name}
            id={`${id}-${name}`}
            type="button"
            role="tab"
            aria-selected={tab === name}
            aria-controls={`${id}-panel`}
            tabIndex={tab === name ? 0 : -1}
            onClick={() => select(name)}
          >
            {t(TAB_LABELS[name])}
          </button>
        ))}
      </div>
      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${tab}`}>
        {tab === 'summary' ? <Summary tree={tree} onTerm={openTerm} /> : <Walk tree={tree} onTerm={openTerm} />}
      </div>
      {sheet && <TermSheet tree={tree} term={sheet.term} onClose={closeSheet} />}
    </div>
  )
}
