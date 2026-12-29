import type { Bilingual } from '../i18n/bilingual'
import { useLocale } from '../i18n/LocaleProvider'
import { ui } from '../i18n/ui'
import { randomSeed } from '../quiz/random'

/** What a lesson's quiz page and the full review share above the questions. */

/** A row of exclusive choices: its label, then one radio button per option. */
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: Bilingual
  options: readonly { value: T; label: Bilingual; disabled?: boolean }[]
  value: T
  onChange: (value: T) => void
}) {
  const { t } = useLocale()
  return (
    <div className="quiz-choice" role="radiogroup" aria-label={t(label)}>
      <span>{t(label)}:</span>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          className={value === option.value ? 'selected' : undefined}
          disabled={option.disabled}
          onClick={() => onChange(option.value)}
        >
          {t(option.label)}
        </button>
      ))}
    </div>
  )
}

export function NewQuestionsButton({ onSeed }: { onSeed: (seed: number) => void }) {
  const { t } = useLocale()
  return (
    <button type="button" className="new-questions" onClick={() => onSeed(randomSeed())}>
      ↻ {t(ui.newQuestions)}
    </button>
  )
}
