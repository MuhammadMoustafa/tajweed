import type { Locale } from '../i18n/bilingual'
import type { DecisionTree, TreeOutcome, TreeQuestion, VerseKey } from './types'

/** A piece of a tree label: plain text, an ayah reference, or a word that opens a term's sheet. */
export type LabelPart = { text: string } | { ref: VerseKey } | { word: string }

/**
 * Splits a tree label into its parts: `[26:63]` is an ayah reference, any other bracketed piece is
 * a word of one of the tree's terms (termOf); everything else is plain text.
 */
export function labelParts(label: string): LabelPart[] {
  return label.split(/\[([^\]]+)\]/).flatMap((piece, i): LabelPart[] => {
    if (i % 2 === 0) return piece ? [{ text: piece }] : []
    return /^\d+:\d+$/.test(piece) ? [{ ref: piece as VerseKey }] : [{ word: piece }]
  })
}

/** The id of the term a bracketed `word` belongs to. */
export function termOf(tree: DecisionTree, locale: Locale, word: string): string {
  const found = Object.entries(tree.terms).find(([, term]) => term.words[locale].includes(word))
  if (!found) throw new Error(`decision tree: no term has the ${locale} word "${word}"`)
  return found[0]
}

/** One case of the tree: the branches taken from the node walked, and the outcome they end in. */
export interface TreeLeaf {
  path: TreeQuestion['branches']
  outcome: TreeOutcome
}

/** Every case under `node`, in the tree's order. */
export const treeLeaves = (node: DecisionTree['root'] | TreeQuestion, path: TreeQuestion['branches'] = []): TreeLeaf[] =>
  node.branches.flatMap((branch) =>
    typeof branch.then === 'string'
      ? [{ path: [...path, branch], outcome: branch.then }]
      : treeLeaves(branch.then, [...path, branch]),
  )
