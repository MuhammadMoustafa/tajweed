import type { Bilingual, Locale } from '../i18n/bilingual'
import type { Mark } from '../tajweed/marks'
import type { ColorToken, RuleId } from '../tajweed/rules'
import type { AnimationId } from '../animations/ids'
import type { MatnId } from '../mutoon/types'
import type { UnitId } from './units'

/** `surah:ayah`, e.g. `112:1`. Text is looked up in src/data/quran.json — never written inline. */
export type VerseKey = `${number}:${number}`

/**
 * `surah:ayah:word`, the word's 1-based position in the ayah, e.g. `1:1:3`. Its text and recited
 * audio are looked up in src/data/quran-words.json (see `getWord` in src/data/quran.ts).
 */
export type WordKey = `${number}:${number}:${number}`

export interface LessonExample {
  verseKey: VerseKey
  note: Bilingual
  /** Named verdicts listed under the note, e.g. one per letter name of an opening. */
  points?: { label: Bilingual; text: Bilingual }[]
  /** Hand-placed highlights for rules the API markup doesn't tag; see src/tajweed/marks.ts. */
  marks?: Mark[]
  /**
   * The words to show of the ayah, instead of the automatic excerpt (src/lessons/quiz.ts
   * exampleExcerpt): 1-based word positions, first to last, counted as the API does (a hizb or waqf
   * sign standing alone is not a word). For a long ayah whose colored letters are far apart, or with none.
   */
  excerpt?: { from: number; to: number }
  /**
   * The API position (1-based) of the word the note is about. It keeps the soft band (`.recited-word`)
   * while nothing is being recited, so the word meant stands out in the shown words; while the audio
   * plays, the band follows the recitation as usual (AyahExample).
   */
  meantWord?: number
  /**
   * Why a long ayah is shown whole: the explicit opt-out. A long example with no `excerpt` and no
   * automatic excerpt must have this (lessons.test.ts). Maintainer-facing, not shown.
   */
  wholeAyah?: string
}

/** What a ra case ends in: the rule it gets, or both allowed. */
export type TreeOutcome = 'tafkheem' | 'tarqeeq' | 'either'

/** One answer to a tree's question. Its label may hold references and terms (labelParts, tree.ts). */
export interface TreeBranch {
  label: Bilingual
  then: TreeQuestion | TreeOutcome
}

export interface TreeQuestion {
  question: Bilingual
  branches: TreeBranch[]
}

/** A term marked in a tree's labels: its sheet shows the letters and links to its lesson. */
export interface TreeTerm {
  name: Bilingual
  /** Arabic letters, spaced. */
  letters: string
  lessonId: string
  /** The bracketed words that mean this term in a label, in each language. */
  words: Record<Locale, string[]>
}

/** A rule's cases as questions answered one at a time (DecisionTreeWidget). */
export interface DecisionTree {
  terms: Record<string, TreeTerm>
  root: {
    question: Bilingual
    /** The main cases; `heading` names each in the summary. */
    branches: (TreeBranch & { heading: Bilingual; then: TreeQuestion })[]
  }
}

/** One case of a summary tree: its name, how long it is held, and its rule's color. */
export interface SummaryLeaf {
  name: Bilingual
  note?: Bilingual
  counts: Bilingual
  color: ColorToken
}

/** Cases shown all at once under the branches they fall in (SummaryTreeView); nothing to answer. */
export interface SummaryTree {
  title: Bilingual
  branches: { heading: Bilingual; groups: { heading?: Bilingual; leaves: SummaryLeaf[] }[] }[]
}

/** A disjointed letter's spoken name, spelled out one box per letter (LetterSpellings). */
export interface LetterSpelling {
  name: Bilingual
  /** The name's Arabic letters, in reading order. Letter names, not Quran text. */
  letters: string[]
  /** Index in `letters` of the madd letter that takes the necessary madd, if the name has one. */
  madd?: number
  note: Bilingual
}

export interface LessonSection {
  heading?: Bilingual
  body?: Bilingual
  /** Letter names spelled out under the section's text. */
  spellings?: LetterSpelling[]
  /** A clip played under this section, e.g. one makharij area per section. */
  animation?: AnimationId
  /** A decision tree shown under the section's text, as a summary and as a walk-through quiz. */
  tree?: DecisionTree
  /** A summary tree shown under the section's text. */
  summaryTree?: SummaryTree
  /** A link shown under the section's text, to another page of the app (a hash route, e.g. `#/letters`). */
  link?: { href: `#/${string}`; label: Bilingual }
  /** The examples of this section's own rule, shown under its text and clip. */
  examples?: LessonExample[]
  /** Rules colored in this section's examples, when they are not the lesson's `focusRules`. */
  highlight?: RuleId[]
  /** In a stepped lesson: the index in `Lesson.quiz` of a choice question asked under this step. */
  check?: number
}

/**
 * "Tap the letters that have `rule` in `verseKey`." The correct answers are never listed here —
 * they are derived from `parseTajweed(getVerseMarkup(verseKey))` (plus `marks`, when given), so
 * the verse text itself stays out of lesson data (see src/lessons/quiz.ts).
 */
export interface QuizTapQuestion {
  kind: 'tap'
  prompt: Bilingual
  verseKey: VerseKey
  /** Any rule id — an API class or a custom one. A custom rule needs `marks` to place it. */
  rule: RuleId
  /** Hand-placed highlights needed to answer a custom-rule question; see src/tajweed/marks.ts. */
  marks?: Mark[]
}

export interface QuizChoiceQuestion {
  kind: 'choice'
  prompt: Bilingual
  options: Bilingual[]
  /** Index into `options`. */
  correctIndex: number
  explanation?: Bilingual
}

export type QuizQuestion = QuizTapQuestion | QuizChoiceQuestion

export interface Lesson {
  /** URL slug: #/lesson/<id> */
  id: string
  /** Lesson number on docs/roadmap.md (the learning path in CLAUDE.md, split into single-rule lessons).
   *  A unit's chapters take fractions of the unit's number (2, 2.1 … 2.5; see units.ts). */
  order: number
  /** The unit this lesson is a chapter of; the home list nests it under the unit's heading. */
  unit?: UnitId
  title: Bilingual
  summary: Bilingual
  sections: LessonSection[]
  /** The sections are steps, shown one more at a time with a Next button, one idea each. */
  stepped?: boolean
  /** The lesson's main clip, shown beside the text (first on phones); sections can add their own. */
  animation?: AnimationId
  /** Rules colored in this lesson's examples; everything else renders uncolored. */
  focusRules: RuleId[]
  /** Examples shown after the sections: those no single section owns (may be empty). Use
   *  `allExamples` (index.ts) for every example of the lesson. */
  examples: LessonExample[]
  /** Set true only after a qualified teacher has checked both languages. */
  reviewed: boolean
  /** Authored questions for the lesson's quiz page (#/lesson/<id>/quiz), drawn alongside questions
   *  generated from the examples and the whole-Quran pool (src/quiz/draw.ts). */
  quiz?: QuizQuestion[]
  /** For a lesson that reads whole surahs (its examples are every ayah of them): its quiz asks only
   *  about those ayat and its authored questions, with no pool verses. */
  quizOnItsSurahs?: boolean
  /** Both classical poems' coverage of this lesson's rule (src/data/mutoon.json), shown in a
   * collapsed panel after the examples as two always-present, clearly separated sections — Tuhfa
   * first, then Jazariyya, each with its own heading and meaning note(s). Line numbers are found
   * in the fetched data, never guessed; every line the poem gives the rule is cited (whole
   * passages, not a sample). A poem with no section on the rule gets `'not-covered'`, which still
   * renders its section (with a "doesn't cover this" line) instead of omitting the poem. When a
   * lesson has a matn panel at all, both `tuhfa` and `jazariyya` are required (lessons.test.ts
   * enforces this) so no lesson can drift to showing only one poem. */
  mutoon?: MatnRefs
}

/** One contiguous range of a poem's lines that states part of a lesson's rule, plus the plain
 * meaning of that passage. A poem's coverage of a rule may need more than one (e.g. qalqalah's
 * letters and, several lines later, how to sound them — see src/lessons/qalqalah.ts). */
export interface MatnPassage {
  from: number
  to?: number
  note: Bilingual
}

/** A poem's coverage of one lesson's rule: the passages that state it, or `'not-covered'` when
 * the poem has no section on it. */
export type MatnCoverage = MatnPassage[] | 'not-covered'

export type MatnRefs = Record<MatnId, MatnCoverage>
