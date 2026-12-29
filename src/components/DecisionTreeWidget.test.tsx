import { fireEvent, render, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { LocaleProvider } from '../i18n/LocaleProvider'
import { ui } from '../i18n/ui'
import { raTree } from '../lessons/ra-tree'
import { treeLeaves } from '../lessons/tree'
import type { TreeQuestion } from '../lessons/types'
import { DecisionTreeWidget } from './DecisionTreeWidget'

afterEach(() => localStorage.clear())

const renderTree = (locale: 'ar' | 'en' = 'en') => {
  localStorage.setItem('tajweed.locale', locale)
  const { container } = render(
    <LocaleProvider>
      <DecisionTreeWidget tree={raTree} />
    </LocaleProvider>,
  )
  return { container, screen: within(container) }
}

describe('decision tree widget', () => {
  it.each(['ar', 'en'] as const)('lists every case once in the %s summary, under its outcome', (locale) => {
    const { container, screen } = renderTree(locale)
    expect(screen.getByRole('tab', { name: ui.treeSummary[locale] })).toHaveAttribute('aria-selected', 'true')
    const cases = Array.from(container.querySelectorAll('.tree-case'))
    expect(cases.map((c) => c.querySelector('h4')!.textContent)).toEqual(raTree.root.branches.map((b) => b.heading[locale]))
    raTree.root.branches.forEach((main, i) => {
      for (const outcome of ['tafkheem', 'tarqeeq', 'either'] as const) {
        const expected = treeLeaves(main.then).filter((l) => l.outcome === outcome).length
        expect(cases[i].querySelectorAll(`.tree-column.${outcome} li`)).toHaveLength(expected)
      }
    })
    expect(container.querySelectorAll('li')).toHaveLength(treeLeaves(raTree.root).length)
    // References and terms are rendered, never their markup.
    expect(container.textContent).not.toMatch(/[[\]]/)
    expect(container.textContent).toContain(locale === 'ar' ? 'هود ٤١' : 'Hud 41')
  })

  it('walks to every case and accepts its outcome', () => {
    const { container, screen } = renderTree()
    fireEvent.click(screen.getByRole('tab', { name: ui.treeQuiz.en }))
    const names = { tafkheem: ui.weightTafkheem.en, tarqeeq: ui.weightTarqeeq.en, either: ui.weightEither.en }
    let walked = 0
    const walk = (node: TreeQuestion, path: number[]) => {
      node.branches.forEach((branch, i) => {
        if (typeof branch.then !== 'string') return walk(branch.then, [...path, i])
        for (const choice of [...path, i]) fireEvent.click(container.querySelectorAll('.tree-choose')[choice])
        fireEvent.click(screen.getByRole('button', { name: names[branch.then] }))
        expect(screen.getByRole('status')).toHaveTextContent(`✓ ${ui.treeRight.en}`)
        fireEvent.click(screen.getByRole('button', { name: `↻ ${ui.treeRestart.en}` }))
        walked++
      })
    }
    walk(raTree.root, [])
    expect(walked).toBe(treeLeaves(raTree.root).length)
  })

  it('names the right answer after a wrong one, and moves focus along the walk', () => {
    const { container, screen } = renderTree()
    fireEvent.click(screen.getByRole('tab', { name: ui.treeQuiz.en }))
    fireEvent.click(screen.getByRole('button', { name: 'It has a vowel' }))
    expect(container.querySelector('.tree-node.current')).toHaveFocus()
    fireEvent.click(screen.getByRole('button', { name: 'Kasra' }))
    fireEvent.click(screen.getByRole('button', { name: ui.weightTafkheem.en }))
    expect(screen.getByRole('status')).toHaveTextContent('✗ The right answer: Light')
  })

  it('switches tabs with the arrow keys', () => {
    const { screen } = renderTree()
    fireEvent.keyDown(screen.getByRole('tab', { name: ui.treeSummary.en }), { key: 'ArrowRight' })
    const quiz = screen.getByRole('tab', { name: ui.treeQuiz.en })
    expect(quiz).toHaveAttribute('aria-selected', 'true')
    expect(quiz).toHaveFocus()
  })

  it.each(['button', 'Escape'])('opens a term’s sheet and closes it with %s, returning focus', (how) => {
    const { screen } = renderTree()
    const term = screen.getAllByRole('button', { name: 'istiʿla' })[0]
    fireEvent.click(term)
    const sheet = screen.getByRole('dialog', { name: 'The istiʿla letters' })
    expect(sheet.querySelector('p[lang="ar"][dir="rtl"]')).toHaveTextContent('خ ص ض غ ط ق ظ')
    expect(within(sheet).getByRole('link')).toHaveAttribute('href', '#/lesson/heavy-light')
    if (how === 'Escape') fireEvent.keyDown(document, { key: 'Escape' })
    else fireEvent.click(within(sheet).getByRole('button', { name: ui.closeSheet.en }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(term).toHaveFocus()
  })
})
