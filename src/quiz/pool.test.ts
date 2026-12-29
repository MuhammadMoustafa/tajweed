import { describe, expect, it } from 'vitest'
import { compareVerseKeys } from '../data/quran'
import quran from '../data/quran.json'
import committedPool from '../data/quiz-pool.json'
import type { RuleId } from '../tajweed/rules'
import { askedMarkup } from '../tajweed/derived'
import { buildQuizPool, isPoolRule, POOL_DERIVED_RULES, TIER_ORDER, tierOf, verseRuleStats, type PoolRuleId, type QuizPool, type VerseRuleStats } from './pool'

// Fixture: the lesson verses in quran.json — real API markup, never typed by hand.
const fixture = quran.verses as Record<string, string>
const source = { name: 'fixture', url: 'fixture', fetchedAt: '2026-01-01' }

const stats = (over: Partial<VerseRuleStats>): VerseRuleStats => ({
  letters: 30,
  targets: 1,
  otherRules: 1,
  confusables: 0,
  lookalikes: 0,
  ...over,
})

/** Every entry must name a pool verse that exercises the rule, all of one tier: hard unless the
 *  rule has none. */
function expectConsistent(pool: QuizPool) {
  for (const [rule, keys] of Object.entries(pool.rules)) {
    if (!isPoolRule(rule as RuleId)) throw new Error(`not a pool rule: ${rule}`)
    const tiers = keys.map((key) => {
      const verse = pool.verses[key]
      expect(verse, `${rule} ${key}`).toBeDefined()
      const markup = askedMarkup(rule as PoolRuleId, key, verse, (next) => pool.verses[next])
      const s = verseRuleStats(markup, rule as PoolRuleId)
      const tier = s && tierOf(s, rule as PoolRuleId)
      expect(tier, `${rule} ${key}`).toBeDefined()
      return tier
    })
    expect(new Set(tiers).size, rule).toBe(1)
    expect([...keys].sort(compareVerseKeys), `${rule} in mushaf order`).toEqual(keys)
    expect(new Set(keys).size, rule).toBe(keys.length)
  }
}

describe('verseRuleStats', () => {
  it('counts the targets of a lesson verse (112:3)', () => {
    expect(verseRuleStats(fixture['112:3'], 'qalaqah')).toMatchObject({ targets: 2, confusables: 0 })
  })

  it('counts both letters of an ikhfa span (97:1) as targets', () => {
    expect(verseRuleStats(fixture['97:1'], 'ikhafa')?.targets).toBe(2)
  })

  it('is undefined when the rule is absent', () => {
    expect(verseRuleStats(fixture['112:3'], 'iqlab')).toBeUndefined()
  })

  it('is undefined when a span of the rule holds no letter', () => {
    // 112:1's tanween (U+064C) belongs to the letter before it; a span of only that has no letter.
    const markup = fixture['112:1'].replace('ٌ', '<tajweed class=madda_obligatory>ٌ</tajweed>')
    expect(verseRuleStats(markup, 'madda_obligatory')).toBeUndefined()
  })
})

describe('tierOf', () => {
  it('puts a short verse with one target and no decoys in easy', () => {
    expect(tierOf(stats({}))).toBe('easy')
  })

  it('puts a long verse with many targets and decoys in hard', () => {
    expect(tierOf(stats({ letters: 150, targets: 4, confusables: 2, lookalikes: 5 }))).toBe('hard')
  })

  it('keeps a long verse without enough decoys out of hard', () => {
    expect(tierOf(stats({ letters: 150, targets: 4, confusables: 0, lookalikes: 1 }))).toBe('medium')
  })

  it('drops a verse too long for any tier', () => {
    expect(tierOf(stats({ letters: 500 }))).toBeUndefined()
  })
})

describe('buildQuizPool (fixture)', () => {
  const pool = buildQuizPool(fixture, { perRule: 2, source })

  it('lists only verses that exercise each rule, from one tier, in mushaf order', () => {
    expectConsistent(pool)
  })

  it('takes a rule’s hard verses, and an easier tier only when it has none', () => {
    const tiersOf = (rule: PoolRuleId) =>
      new Set(
        Object.values(fixture).flatMap((markup) => {
          const s = verseRuleStats(markup, rule)
          return (s && tierOf(s, rule)) ?? []
        }),
      )
    for (const [rule, keys] of Object.entries(pool.rules) as [PoolRuleId, string[]][]) {
      const best = TIER_ORDER.find((d) => tiersOf(rule).has(d))
      const s = verseRuleStats(fixture[keys[0]], rule)!
      expect(tierOf(s, rule), rule).toBe(best)
    }
  })

  it('picks lesson verses for the qalqalah rule', () => {
    const picked = pool.rules.qalaqah ?? []
    expect(picked.length).toBeGreaterThan(0)
    // Every verse the pool picks for qalqalah must actually contain it; the set grows as lessons
    // add example verses, so check the property rather than a hardcoded list of keys.
    expect(picked.every((key) => /class=qalaqah>/.test(fixture[key]))).toBe(true)
  })

  it('caps each rule', () => {
    for (const keys of Object.values(pool.rules)) expect(keys.length).toBeLessThanOrEqual(2)
  })

  it('keeps only the verses some rule uses', () => {
    expect(new Set(Object.keys(pool.verses))).toEqual(new Set(Object.values(pool.rules).flat()))
  })

  it('is deterministic', () => {
    expect(buildQuizPool(fixture, { perRule: 2, source })).toEqual(pool)
  })
})

describe('committed src/data/quiz-pool.json', () => {
  const pool = committedPool as QuizPool

  it('matches the current tiering (rerun npm run build-quiz-pool after changing it)', () => {
    expectConsistent(pool)
  })

  it('stays within its 400 KB budget', () => {
    expect(new TextEncoder().encode(JSON.stringify(pool, null, 1)).length).toBeLessThanOrEqual(400 * 1024)
  })

  it('has many verses for every rule it holds', () => {
    for (const rule of ['qalaqah', 'madda_normal', ...POOL_DERIVED_RULES] as const) {
      expect(pool.rules[rule]?.length, rule).toBeGreaterThanOrEqual(18)
    }
    for (const [rule, keys] of Object.entries(pool.rules)) expect(keys.length, rule).toBeGreaterThanOrEqual(11)
  })
})
