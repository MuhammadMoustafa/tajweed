import type { Bilingual } from '../i18n/bilingual'
import { useLocale } from '../i18n/LocaleProvider'
import { ui } from '../i18n/ui'
import { DIFFICULTY_LABEL } from '../quiz/difficultyLabel'
import { DIFFICULTIES, type Difficulty } from '../quiz/pool'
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
    <div className="difficulty" role="radiogroup" aria-label={t(label)}>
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

export function DifficultyChoice({ value, onChange }: { value: Difficulty; onChange: (value: Difficulty) => void }) {
  return (
    <Choice
      label={ui.difficulty}
      options={DIFFICULTIES.map((d) => ({ value: d, label: DIFFICULTY_LABEL[d] }))}
      value={value}
      onChange={onChange}
    />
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
