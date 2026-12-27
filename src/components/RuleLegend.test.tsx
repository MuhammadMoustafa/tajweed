import { render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { LocaleProvider } from '../i18n/LocaleProvider'
import { findLesson } from '../lessons'
import { ALL_RULES, type RuleId } from '../tajweed/rules'
import { RuleLegend } from './RuleLegend'

afterEach(() => {
  localStorage.clear()
})

/** The legend's rows (one <li> per color), each with its text, in the given language. */
const legendRows = (locale: 'ar' | 'en', rules: readonly RuleId[]) => {
  localStorage.setItem('tajweed.locale', locale)
  const { container } = render(
    <LocaleProvider>
      <RuleLegend rules={rules} />
    </LocaleProvider>,
  )
  return [...container.querySelectorAll('.legend li')].map((li) => li.textContent ?? '')
}

describe('RuleLegend', () => {
  it.each(['en', 'ar'] as const)('shows rules that share a color as one row with every name (%s)', (locale) => {
    // idgham-letters: its three focus rules are all on the silent color.
    const rules = findLesson('idgham-letters')!.focusRules
    const rows = legendRows(locale, rules)
    expect(rows).toHaveLength(1)
    for (const id of rules) expect(rows[0]).toContain(ALL_RULES[id].name[locale])
  })

  it.each(['en', 'ar'] as const)('keeps rules with distinct colors in separate rows (%s)', (locale) => {
    const rules: RuleId[] = ['qalaqah', 'ikhafa', 'idgham_mithlayn']
    expect(legendRows(locale, rules)).toEqual(rules.map((id) => ALL_RULES[id].name[locale]))
  })
})
