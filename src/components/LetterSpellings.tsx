import { useLocale } from '../i18n/LocaleProvider'
import type { LetterSpelling } from '../lessons/types'
import { TAJWEED_RULES } from '../tajweed/rules'

/** Letter names spelled out, a box per letter; the necessary-madd letter has its rule's color. */
export function LetterSpellings({ spellings }: { spellings: LetterSpelling[] }) {
  const { t } = useLocale()
  const rule = TAJWEED_RULES.madda_necessary
  const color = `var(--tj-${rule.color})`
  return (
    <ul className="spellings">
      {spellings.map(({ name, letters, madd, note }) => (
        <li key={name.en} className="card">
          <strong>{t(name)}</strong>
          <span className="spelling-letters" lang="ar" dir="rtl">
            {letters.map((letter, i) => (
              <span key={i} {...(i === madd && { style: { color, borderColor: color }, title: t(rule.name) })}>
                {letter}
              </span>
            ))}
          </span>
          <small>{t(note)}</small>
        </li>
      ))}
    </ul>
  )
}
