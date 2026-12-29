import { useMemo, useSyncExternalStore } from 'react'
import { isRuleId, type RuleId } from './tajweed/rules'

/**
 * Per-device learning progress, the only module that reads or writes it: which lessons are marked
 * "learned", every quiz attempt taken, and which questions quizzes have asked. Three localStorage
 * keys, each wrapped in try/catch so a
 * page still renders correctly when storage is unavailable (private browsing, restricted
 * WebViews) — changes just stop persisting across reloads and instead only last the session.
 * Everything read back is validated record by record (a hand-edited, stale or corrupt record is
 * dropped, its valid siblings kept), and a change another tab makes to either key notifies this
 * tab's subscribers through the window `storage` event.
 */
const STORAGE_KEY = 'tajweed.progress'
const ATTEMPTS_KEY = 'tajweed.progress.attempts'
/** Storage format version for the attempts key, so a future format change can detect and skip
 *  (or migrate) data it doesn't recognize instead of throwing. */
const ATTEMPTS_VERSION = 1
const ASKED_KEY = 'tajweed.progress.asked'
const ASKED_VERSION = 1
/** The questions remembered per quiz; older ones are forgotten and may come again. Far more than
 *  an attempt, and more than most lessons can ask. */
const MAX_ASKED_PER_SCOPE = 500
/** Oldest attempts are dropped past this, per lesson. */
const MAX_ATTEMPTS_PER_LESSON = 20

type Listener = () => void
const listeners = new Set<Listener>()

function emit(): void {
  for (const listener of listeners) listener()
}

/** Another tab wrote one of the keys, or cleared storage (`key === null`): re-read and notify.
 *  The browser fires this only in the other tabs, never in the one that wrote. */
function onStorage(event: StorageEvent): void {
  if (event.key === null || event.key === STORAGE_KEY || event.key === ATTEMPTS_KEY) emit()
}

/** The window listener lives only while someone is subscribed, so nothing outlives the last view. */
function subscribe(listener: Listener): () => void {
  if (listeners.size === 0) window.addEventListener('storage', onStorage)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('storage', onStorage)
  }
}

// ---- Storage ----------------------------------------------------------------------------------

/**
 * One validated localStorage value. `cachedRaw` mirrors the last string actually read from (or
 * successfully written to) storage, so `read` only re-parses when storage truly changed — required
 * for useSyncExternalStore, which needs a stable snapshot across renders when nothing changed.
 * `parse(null)` is the empty value. Nothing here throws: without storage a write or clear still
 * applies for this session, and `cachedRaw` stays at what storage really holds, so a later read
 * doesn't undo it by re-parsing stale content.
 */
function storedValue<T>(key: string, parse: (raw: string | null) => T) {
  let cachedRaw: string | null = null
  let cached = parse(null)
  const read = (): T => {
    let raw: string | null
    try {
      raw = localStorage.getItem(key)
    } catch {
      raw = null
    }
    if (raw !== cachedRaw) {
      cachedRaw = raw
      cached = parse(raw)
    }
    return cached
  }
  return {
    read,
    write(next: T, raw: string): void {
      cached = next
      try {
        localStorage.setItem(key, raw)
        cachedRaw = raw
      } catch {
        // Storage unavailable or full.
      }
    },
    clear(): void {
      read() // the baseline is what storage holds right now
      cached = parse(null)
      try {
        localStorage.removeItem(key)
        cachedRaw = null
      } catch {
        // Storage unavailable: a reload reads the old data again.
      }
    },
  }
}

// ---- Learned lessons -------------------------------------------------------------------------

/** The learned-lesson ids: a JSON array of strings. Anything else (corrupt JSON, a non-array such
 *  as a bare string, which would otherwise spread into its characters) reads as none learned;
 *  a non-string element is dropped and the string ids beside it kept. */
function parseIds(raw: string | null): Set<string> {
  if (!raw) return new Set()
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((id): id is string => typeof id === 'string'))
  } catch {
    return new Set()
  }
}

const learnedStore = storedValue<ReadonlySet<string>>(STORAGE_KEY, parseIds)
const readAll = learnedStore.read

/** Whether `id` is currently marked learned. */
export function isLessonLearned(id: string): boolean {
  return readAll().has(id)
}

/** Marks (or unmarks) a lesson as learned and persists it. Never throws, even if storage does. */
export function setLessonLearned(id: string, learned: boolean): void {
  const current = readAll()
  if (current.has(id) === learned) return

  const next = new Set(current)
  if (learned) next.add(id)
  else next.delete(id)
  learnedStore.write(next, JSON.stringify([...next]))

  emit()
}

// ---- Quiz attempts ----------------------------------------------------------------------------

/**
 * One question's outcome in a recorded attempt. `rule` is the rule a generated "tap" or "which
 * rule?" question tested (src/quiz/draw.ts); an authored multiple-choice question has none.
 */
export interface QuestionResult {
  rule?: RuleId
  correct: boolean
}

/** One completed quiz attempt (src/components/Quiz.tsx), recorded when Check is pressed with
 *  every question answered. */
export interface QuizAttempt {
  /** `new Date().toISOString()`. */
  date: string
  score: { correct: number; total: number }
  results: readonly QuestionResult[]
}

const EMPTY_ATTEMPTS: readonly QuizAttempt[] = []
const EMPTY_ATTEMPTS_BY_LESSON: Record<string, QuizAttempt[]> = {}
const EMPTY_LEARNED: ReadonlySet<string> = new Set()

/** A result's `rule`, when present, must be a rule this app knows (src/tajweed/rules.ts): the
 *  progress page looks its name and color up by id. */
function isQuestionResult(value: unknown): value is QuestionResult {
  if (!value || typeof value !== 'object') return false
  const r = value as Record<string, unknown>
  return typeof r.correct === 'boolean' && (r.rule === undefined || (typeof r.rule === 'string' && isRuleId(r.rule)))
}

/** A stored attempt is what recordQuizAttempt writes: a parseable date, at least one result (one
 *  per question, authored questions included), and a score derived from those results — `total` is
 *  their count and `correct` the number answered right. A `difficulty` field written before the
 *  quiz had one level is ignored, so such an attempt still loads. */
function isQuizAttempt(value: unknown): value is QuizAttempt {
  if (!value || typeof value !== 'object') return false
  const a = value as Record<string, unknown>
  if (typeof a.date !== 'string' || Number.isNaN(Date.parse(a.date))) return false
  if (!Array.isArray(a.results) || a.results.length === 0 || !a.results.every(isQuestionResult)) return false
  if (!a.score || typeof a.score !== 'object') return false
  const score = a.score as Record<string, unknown>
  return score.total === a.results.length && score.correct === a.results.filter((r) => r.correct).length
}

/** Parses the attempts envelope, discarding anything that isn't recognizably this shape: missing
 *  or mismatched `version` (older or foreign data), corrupt JSON, or an individual attempt that
 *  doesn't validate — so a bad or outdated record never breaks the whole page. */
function parseAttempts(raw: string | null): Record<string, QuizAttempt[]> {
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object') return {}
    const envelope = parsed as Record<string, unknown>
    if (envelope.version !== ATTEMPTS_VERSION || !envelope.attempts || typeof envelope.attempts !== 'object') return {}

    const result: Record<string, QuizAttempt[]> = {}
    for (const [lessonId, list] of Object.entries(envelope.attempts as Record<string, unknown>)) {
      if (!Array.isArray(list)) continue
      const valid = list.filter(isQuizAttempt)
      if (valid.length > 0) result[lessonId] = valid.slice(-MAX_ATTEMPTS_PER_LESSON)
    }
    return result
  } catch {
    return {}
  }
}

const attemptsStore = storedValue(ATTEMPTS_KEY, parseAttempts)
const readAttempts = attemptsStore.read

function writeAttempts(next: Record<string, QuizAttempt[]>): void {
  attemptsStore.write(next, JSON.stringify({ version: ATTEMPTS_VERSION, attempts: next }))
  emit()
}

/** `lessonId`'s recorded attempts, oldest first. */
export function attemptsForLesson(lessonId: string): readonly QuizAttempt[] {
  return readAttempts()[lessonId] ?? EMPTY_ATTEMPTS
}

/** Whether `lessonId` has at least one recorded attempt. */
export function hasAttempts(lessonId: string): boolean {
  return attemptsForLesson(lessonId).length > 0
}

/** Share of correct answers that passes a quiz (maintainer, 2026-09-29). */
export const PASS_RATIO = 0.8

/** Whether `score` passes the quiz, which marks its lesson learned (recordQuizAttempt). */
export const passesQuiz = (score: QuizAttempt['score']): boolean => score.correct >= PASS_RATIO * score.total

/** The fewest correct answers of `total` that pass. */
export const correctToPass = (total: number): number => {
  let correct = 0
  while (correct < total && !passesQuiz({ correct, total })) correct++
  return correct
}

/** The attempts key of the full review (#/review), which is not a lesson: passing it marks nothing
 *  learned. No lesson may use this id. */
export const REVIEW_ATTEMPTS_ID = 'review'

/**
 * Records one completed attempt for `lessonId` (or REVIEW_ATTEMPTS_ID): `results` in question order, score derived from
 * them. Keeps only the last MAX_ATTEMPTS_PER_LESSON attempts per lesson. A passing attempt
 * (`passesQuiz`) also marks a lesson learned, so "next" moves on; a failing one never unmarks
 * it. Never throws.
 */
export function recordQuizAttempt(lessonId: string, results: readonly QuestionResult[]): void {
  if (results.length === 0) return
  const attempt: QuizAttempt = {
    date: new Date().toISOString(),
    score: { correct: results.filter((r) => r.correct).length, total: results.length },
    results: results.map((r) => (r.rule ? { rule: r.rule, correct: r.correct } : { correct: r.correct })),
  }
  const current = readAttempts()
  const forLesson = [...(current[lessonId] ?? []), attempt].slice(-MAX_ATTEMPTS_PER_LESSON)
  writeAttempts({ ...current, [lessonId]: forLesson })
  if (lessonId !== REVIEW_ATTEMPTS_ID && passesQuiz(attempt.score)) setLessonLearned(lessonId, true)
}

/** The most recent of `attempts` (stored oldest first). Shared by the lesson card's grade side
 *  panel (src/components/LessonCard.tsx) and the progress page (src/components/ProgressPage.tsx)
 *  so "last score" means the same attempt in both places. */
export function lastAttempt(attempts: readonly QuizAttempt[]): QuizAttempt | undefined {
  return attempts[attempts.length - 1]
}

/** The attempt with the highest correct/total ratio among `attempts`; ties keep the earlier one. */
export function bestAttempt(attempts: readonly QuizAttempt[]): QuizAttempt | undefined {
  return attempts.reduce<QuizAttempt | undefined>((best, attempt) => {
    if (!best) return attempt
    return attempt.score.correct / attempt.score.total > best.score.correct / best.score.total ? attempt : best
  }, undefined)
}

/** Accuracy per rule, across every recorded attempt of every lesson: correct/total counts,
 *  weakest (lowest accuracy) first, ties broken by more attempts first. Only rules that have
 *  actually been asked appear. */
export interface RuleStat {
  rule: RuleId
  correct: number
  total: number
}

export function ruleStatsFromAttempts(attemptsByLesson: Readonly<Record<string, readonly QuizAttempt[]>>): RuleStat[] {
  const byRule = new Map<RuleId, { correct: number; total: number }>()
  for (const attempts of Object.values(attemptsByLesson)) {
    for (const attempt of attempts) {
      for (const result of attempt.results) {
        if (!result.rule) continue
        const entry = byRule.get(result.rule) ?? { correct: 0, total: 0 }
        entry.total += 1
        if (result.correct) entry.correct += 1
        byRule.set(result.rule, entry)
      }
    }
  }
  return [...byRule.entries()]
    .map(([rule, stats]) => ({ rule, ...stats }))
    .sort((a, b) => a.correct / a.total - b.correct / b.total || b.total - a.total)
}

// ---- Asked questions --------------------------------------------------------------------------

/** Scope (a lesson id, or REVIEW_ATTEMPTS_ID) to the keys of the questions asked, oldest first. */
type Asked = Record<string, string[]>

/** `keys` without earlier duplicates, the newest MAX_ASKED_PER_SCOPE. */
const newestAsked = (keys: readonly string[]): string[] =>
  [...new Set([...keys].reverse())].slice(0, MAX_ASKED_PER_SCOPE).reverse()

/** Like parseAttempts: anything not this shape is dropped, and in a list anything not a string. */
function parseAsked(raw: string | null): Asked {
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw) as { version?: unknown; asked?: unknown } | null
    if (parsed?.version !== ASKED_VERSION || !parsed.asked || typeof parsed.asked !== 'object') return {}
    return Object.fromEntries(
      Object.entries(parsed.asked).flatMap(([scope, keys]) =>
        Array.isArray(keys) ? [[scope, newestAsked(keys.filter((k): k is string => typeof k === 'string'))]] : [],
      ),
    )
  } catch {
    return {}
  }
}

const askedStore = storedValue(ASKED_KEY, parseAsked)

/** The questions `scope`'s quiz has asked, least recently asked first. */
export function askedQuestions(scope: string): readonly string[] {
  return askedStore.read()[scope] ?? []
}

/** Remembers that `scope`'s quiz has now asked `keys`. Never throws; no subscriber is told, so
 *  an attempt on screen is not redrawn. */
export function recordAskedQuestions(scope: string, keys: readonly string[]): void {
  const next = { ...askedStore.read(), [scope]: newestAsked([...askedQuestions(scope), ...keys]) }
  askedStore.write(next, JSON.stringify({ version: ASKED_VERSION, asked: next }))
}

/**
 * Clears every learned lesson, recorded attempt and asked question. Never throws. When storage
 * refuses to remove a key, the reset still applies for this session (the old data never comes back
 * while the page is open) but is not persisted: a reload reads the old data again.
 */
export function resetAllProgress(): void {
  learnedStore.clear()
  attemptsStore.clear()
  askedStore.clear()
  emit()
}

// ---- Hook ---------------------------------------------------------------------------------------

export interface ProgressState {
  learnedIds: ReadonlySet<string>
  isLearned: (id: string) => boolean
  count: number
  attemptsFor: (lessonId: string) => readonly QuizAttempt[]
  hasAttempts: (lessonId: string) => boolean
  ruleStats: readonly RuleStat[]
  reset: () => void
}

/** Learning progress kept in sync across every component that calls this hook: learned lessons and
 *  quiz attempts share one change notification, since both live in this module. */
export function useProgress(): ProgressState {
  const learnedIds = useSyncExternalStore(subscribe, readAll, () => EMPTY_LEARNED)
  const attempts = useSyncExternalStore(subscribe, readAttempts, () => EMPTY_ATTEMPTS_BY_LESSON)
  const ruleStats = useMemo(() => ruleStatsFromAttempts(attempts), [attempts])

  return {
    learnedIds,
    isLearned: (id: string) => learnedIds.has(id),
    count: learnedIds.size,
    attemptsFor: (id: string) => attempts[id] ?? EMPTY_ATTEMPTS,
    hasAttempts: (id: string) => (attempts[id]?.length ?? 0) > 0,
    ruleStats,
    reset: resetAllProgress,
  }
}
