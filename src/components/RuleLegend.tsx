import { joinBilingual, type Bilingual } from '../i18n/bilingual'
import { useLocale } from '../i18n/LocaleProvider'
import { ui } from '../i18n/ui'
import { ALL_RULES, type ColorToken, type RuleId } from '../tajweed/rules'

interface LegendRow {
  color: ColorToken
  names: Bilingual
}

/**
 * One row per color, in first-appearance order: rules that share a token (e.g. the three idgham
 * kinds, all silent) sit under one swatch with their names joined.
 */
function legendRows(rules: readonly RuleId[]): LegendRow[] {
  const namesByColor = new Map<ColorToken, Bilingual[]>()
  for (const id of rules) {
    const { color, name } = ALL_RULES[id]
    namesByColor.set(color, [...(namesByColor.get(color) ?? []), name])
  }
  return [...namesByColor].map(([color, names]) => ({ color, names: joinBilingual(names) }))
}

/** Color is never the only signal: every colored rule is named here. */
export function RuleLegend({ rules }: { rules: readonly RuleId[] }) {
  const { t } = useLocale()
  return (
    <aside className="legend" aria-label={t(ui.legend)}>
      <h3>{t(ui.legend)}</h3>
      <ul>
        {legendRows(rules).map(({ color, names }) => (
          <li key={color}>
            <span className="swatch" style={{ background: `var(--tj-${color})` }} aria-hidden="true" />
            {t(names)}
          </li>
        ))}
      </ul>
    </aside>
  )
}
