/**
 * Downloads the whole Quran's tajweed markup (Hafs) in one API call and picks quiz verses for
 * every rule (hard ones, see src/quiz/pool.ts), writing src/data/quiz-pool.json. The JSON is
 * committed and precached so quizzes work offline; it must stay within BUDGET_BYTES.
 *
 * Run:  npm run build-quiz-pool
 */
import { buildQuizPool } from '../src/quiz/pool.ts'
import { jsonText, writeTextFiles } from './lib/fetch.ts'
import { fetchTajweedVerses, tajweedSource } from './lib/quran-api.ts'

const OUT = new URL('../src/data/quiz-pool.json', import.meta.url)
const BUDGET_BYTES = 400 * 1024
// The most verses a rule draws from; raise it while the pool stays within BUDGET_BYTES.
const PER_RULE = 18

// All 6,236 verses, each with nonempty markup (fetchTajweedVerses checks the response).
const all = await fetchTajweedVerses()

const pool = buildQuizPool(all, { perRule: PER_RULE, source: tajweedSource() })
const json = jsonText(pool, 1)
const bytes = Buffer.byteLength(json, 'utf8')

for (const [rule, keys] of Object.entries(pool.rules)) console.log(`${rule.padEnd(20)} ${keys.length}`)
console.log(`${Object.keys(pool.verses).length} verses, ${(bytes / 1024).toFixed(1)} KB (budget ${BUDGET_BYTES / 1024} KB)`)
if (bytes > BUDGET_BYTES) throw new Error('quiz pool is over budget: lower PER_RULE or the tier length limits')

await writeTextFiles([{ url: OUT, text: json }])
console.log('Wrote src/data/quiz-pool.json')
