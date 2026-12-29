import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { LocaleProvider } from '../i18n/LocaleProvider'
import { maddBadalSilah } from '../lessons/badal-silah'
import { LessonView } from './LessonView'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

const EXPECTED = {
  ar: {
    title: 'المدّ: ما الذي بعد حرف المدّ؟',
    branches: ['لا همزة ولا سكون: حركتان', 'بعده همزة', 'بعده سكون', 'حرف لين قبل آخر الكلمة'],
    cases: [
      'الطبيعي ٢', 'البدل ٢', 'الصلة الصغرى ٢', 'العوض ٢',
      'الواجب المتصل ٤ أو ٥', 'الجائز المنفصل ٤ أو ٥', 'الصلة الكبرى ٤ أو ٥',
      'كلْمي مثقَّل ٦', 'كلْمي مخفَّف ٦', 'حرفي مثقَّل ٦', 'حرفي مخفَّف ٦',
      'العارض للسكون ٢ أو ٤ أو ٦', 'مدّ اللين ٢ أو ٤ أو ٦',
    ],
  },
  en: {
    title: 'Madd: what comes after the madd letter?',
    branches: ['No hamza and no sukun: 2 counts', 'A hamza follows', 'A sukun follows', 'A leen letter before the last letter of the word'],
    cases: [
      'Natural madd 2', 'Badal 2', 'Silah sughra 2', 'ʿIwad 2',
      'Wajib muttasil 4 or 5', 'Jaiz munfasil 4 or 5', 'Silah kubra 4 or 5',
      'Kalimi muthaqqal 6', 'Kalimi mukhaffaf 6', 'Harfi muthaqqal 6', 'Harfi mukhaffaf 6',
      'ʿArid lis-sukun 2, 4 or 6', 'Leen 2, 4 or 6',
    ],
  },
}

const COLORS = [
  ...Array<string>(4).fill('normal'),
  ...Array<string>(3).fill('obligatory'),
  ...Array<string>(4).fill('necessary'),
  ...Array<string>(2).fill('permissible'),
]

describe('madd summary tree', () => {
  it.each(['ar', 'en'] as const)('ends the badal and silah lesson, every madd with its counts and color (%s)', (locale) => {
    localStorage.setItem('tajweed.locale', locale)
    const { container } = render(
      <LocaleProvider>
        <LessonView lesson={maddBadalSilah} />
      </LocaleProvider>,
    )
    expect(document.documentElement).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr')
    expect(document.documentElement).toHaveAttribute('lang', locale)
    const tree = container.querySelector('.lesson-text > section:last-of-type .summary-tree')!
    const texts = (selector: string) => Array.from(tree.querySelectorAll(selector), (el) => el.textContent)
    expect(texts('h3')).toEqual([EXPECTED[locale].title])
    expect(texts('h4')).toEqual(EXPECTED[locale].branches)
    const cases = Array.from(tree.querySelectorAll('li'))
    expect(cases.map((li) => `${li.querySelector('strong')!.textContent} ${li.querySelector('.summary-counts')!.textContent}`)).toEqual(EXPECTED[locale].cases)
    expect(cases.map((li) => li.style.borderInlineStartColor)).toEqual(COLORS.map((color) => `var(--tj-madd-${color})`))
  })
})
