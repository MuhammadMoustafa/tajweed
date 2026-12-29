import { describe, expect, it } from 'vitest'
import { surahName } from '../data/quran'
import type { Bilingual } from '../i18n/bilingual'
import { findLesson } from './index'
import { raTree } from './ra-tree'
import { labelParts, termOf, treeLeaves } from './tree'
import type { TreeQuestion } from './types'

const questions = (node: TreeQuestion): TreeQuestion[] => [
  node,
  ...node.branches.flatMap((b) => (typeof b.then === 'string' ? [] : questions(b.then))),
]

const all = questions(raTree.root)
const labels: Bilingual[] = all.flatMap((q) => [q.question, ...q.branches.map((b) => b.label)])

describe('ra decision tree', () => {
  it('ends every case in an outcome, keeping each case of the approved tree', () => {
    expect(treeLeaves(raTree.root).map((l) => l.outcome)).toEqual([
      // With a vowel
      'tafkheem', 'tarqeeq', 'tarqeeq',
      // Sakin, reading on
      'tafkheem', 'tafkheem', 'tafkheem', 'tafkheem', 'either', 'tarqeeq',
      // Sakin by stopping
      'tafkheem', 'tafkheem', 'tarqeeq', 'tarqeeq', 'tafkheem', 'tarqeeq', 'either',
    ])
  })

  it('has both languages everywhere, with the same references and terms in each', () => {
    const marked = (label: Bilingual, locale: 'ar' | 'en') =>
      labelParts(label[locale]).flatMap((p) => ('ref' in p ? [p.ref] : 'word' in p ? [termOf(raTree, locale, p.word)] : []))
    const headings = raTree.root.branches.map((b) => b.heading)
    const names = Object.values(raTree.terms).map((t) => t.name)
    for (const label of [...labels, ...headings, ...names]) {
      expect(label.ar.trim()).toBeTruthy()
      expect(label.en.trim()).toBeTruthy()
      expect(marked(label, 'ar'), label.en).toEqual(marked(label, 'en'))
    }
  })

  it('cites real surahs, and links each term to a lesson that exists', () => {
    const parts = labels.flatMap((l) => labelParts(l.ar))
    const refs = parts.flatMap((p) => ('ref' in p ? [p.ref] : []))
    expect(refs).toEqual(expect.arrayContaining(['11:41', '26:63', '12:99', '34:12']))
    for (const ref of refs) expect(() => surahName(Number(ref.split(':')[0]))).not.toThrow()
    for (const term of Object.values(raTree.terms)) expect(findLesson(term.lessonId)).toBeDefined()
  })
})
