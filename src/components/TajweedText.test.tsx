import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LocaleProvider } from '../i18n/LocaleProvider'
import { getVerseMarkup } from '../data/quran'
import { tapCorrectIndices } from '../lessons/quiz'
import { TajweedText } from './TajweedText'

const markup = 'قُلْ هُوَ <tajweed class=ham_wasl>ٱ</tajweed>للَّهُ أَحَ<tajweed class=qalaqah>د</tajweed>ٌ <span class=end>١</span>'

const renderText = (highlight?: Parameters<typeof TajweedText>[0]['highlight']) =>
  render(
    <LocaleProvider>
      <TajweedText markup={markup} highlight={highlight} />
    </LocaleProvider>,
  )

describe('TajweedText', () => {
  it('colors every rule by default', () => {
    const { container } = renderText()
    expect(container.querySelectorAll('span[title]')).toHaveLength(2)
  })

  it('colors only highlighted rules and keeps the rest as plain text', () => {
    const { container } = renderText(['qalaqah'])
    const colored = container.querySelectorAll('span[title]')
    expect(colored).toHaveLength(1)
    expect(colored[0]).toHaveTextContent('د')
    expect(colored[0]).toHaveStyle({ color: 'var(--tj-qalqalah)' })
    expect(container.querySelector('.quran')?.textContent).toContain('ٱللَّهُ')
  })

  it('colors a small alif apart from its letter with a word joiner that the text does not hold', () => {
    const { container } = render(
      <LocaleProvider>
        <TajweedText markup={'\u0645\u064E<tajweed class=madda_normal>\u0670</tajweed>'} />
      </LocaleProvider>,
    )
    expect(container.querySelector('.quran span')!.textContent).toBe('\u2060\u0670')
    expect(container.querySelector('.quran')!.textContent).toBe('\u0645\u064E\u2060\u0670')
  })

  it('shows the ayah number', () => {
    const { container } = renderText()
    expect(container.querySelector('.ayah-number')).toHaveTextContent('١')
    // The mushaf font draws the ornament around the digits: no brackets of our own.
    expect(container.querySelector('.ayah-number')!.textContent).toBe('\u00A0١')
  })
})

describe('TajweedText answer words', () => {
  // 112:3 has two qalqalah letters, in its second and fourth words.
  const verse = getVerseMarkup('112:3')!
  const correct = tapCorrectIndices(verse, 'qalaqah')

  it('shows only the words holding a marked letter, in verse order, and colors only the marked letters', () => {
    const { container } = render(
      <LocaleProvider>
        <TajweedText markup={verse} answerWords={{ state: 'correct', marked: correct }} />
      </LocaleProvider>,
    )
    const quran = container.querySelector('.quran')!
    expect(quran.textContent).toBe('يَلِدۡ يُولَدۡ')
    expect(quran.querySelectorAll('.answer-word')).toHaveLength(2)
    const colored = [...quran.querySelectorAll('span span')]
    expect(colored.map((span) => span.textContent)).toEqual(['دۡ', 'دۡ'])
    for (const span of colored) expect(span).toHaveStyle({ color: 'var(--tj-quiz-correct)' })
    expect(quran.querySelector('.ayah-number')).toBeNull()
  })

  it('colors the marked letters in the state given: missed letters in the missed color', () => {
    const { container } = render(
      <LocaleProvider>
        <TajweedText markup={verse} answerWords={{ state: 'missed', marked: [correct[1]] }} />
      </LocaleProvider>,
    )
    const colored = [...container.querySelectorAll('.quran span span')]
    expect(colored.map((span) => span.textContent)).toEqual(['دۡ'])
    expect(colored[0]).toHaveStyle({ color: 'var(--tj-quiz-missed)' })
  })

  it('lists a wrong pick that is a small letter standing as its own grapheme', () => {
    // U+06E5 (small waw) between two spaces: no Arabic letter, so its piece is no API word.
    const spaced = 'ل\u064E \u06E5 ب'
    const { container } = render(
      <LocaleProvider>
        <TajweedText markup={spaced} answerWords={{ state: 'wrong', marked: [1] }} />
      </LocaleProvider>,
    )
    const colored = [...container.querySelectorAll('.quran span span')]
    expect(colored.map((span) => span.textContent)).toEqual(['\u06E5'])
    expect(colored[0]).toHaveStyle({ color: 'var(--tj-quiz-wrong)' })
  })
})
