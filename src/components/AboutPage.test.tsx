import { act, render, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import { LocaleProvider } from '../i18n/LocaleProvider'
import { formatTemplate, ui } from '../i18n/ui'
import { APP_VERSION } from '../update/appVersion'
import { getMatnMeta } from '../data/mutoon'
import { AboutPage } from './AboutPage'

afterEach(() => {
  localStorage.clear()
  window.location.hash = ''
})

const renderIn = (locale: 'ar' | 'en', node: React.ReactNode) => {
  localStorage.setItem('tajweed.locale', locale)
  const { container } = render(<LocaleProvider>{node}</LocaleProvider>)
  return within(container)
}

describe('About page: version and updates', () => {
  it('shows the app version, and in a browser no update check', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const screen = renderIn('en', <AboutPage />)
    expect(screen.getByText(/^Version \d+\.\d+\.\d+$/)).toHaveClass('app-version')
    expect(screen.queryByRole('button', { name: ui.checkForUpdates.en })).toBeNull()
    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockRestore()
  })
})

describe('About page: cards', () => {
  const cardOrder = (locale: 'ar' | 'en') => [
    ui.aboutVersionTitle[locale],
    ui.aboutWhatTitle[locale],
    ui.aboutSourcesTitle[locale],
    ui.aboutReviewTitle[locale],
    ui.aboutContactTitle[locale],
  ]

  for (const locale of ['ar', 'en'] as const) {
    it(`has one open card per section, in order (${locale})`, () => {
      const screen = renderIn(locale, <AboutPage />)
      const cards = screen.getByRole('article').querySelectorAll('section.about-card')
      expect(cards).toHaveLength(5)
      expect([...cards].map((card) => card.querySelector('h3')?.textContent)).toEqual(cardOrder(locale))
    })
  }

  it('renders its source links in both languages', () => {
    for (const locale of ['ar', 'en'] as const) {
      const screen = renderIn(locale, <AboutPage />)
      for (const key of ['aboutWhatTitle', 'aboutSourcesTitle', 'aboutReviewTitle', 'aboutVersionTitle', 'aboutContactTitle'] as const) {
        expect(screen.getByRole('heading', { name: ui[key][locale] })).toBeInTheDocument()
      }
      const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'))
      expect(hrefs).toEqual(
        expect.arrayContaining([
          'https://quran.com',
          'https://everyayah.com',
          'https://fonts.qurancomplex.gov.sa/',
          'https://www.alukah.net/sharia/0/57837/',
          'https://www.alukah.net/sharia/0/58168/',
          'https://github.com/MuhammadMoustafa/tajweed',
        ]),
      )
      expect(hrefs.filter((h) => h?.includes('/@fontsource/'))).toHaveLength(2)
      expect(screen.getByText(formatTemplate(locale, ui.appVersion, { version: APP_VERSION }))).toHaveClass('app-version')
    }
  })

  it('leaves the poem items to the page direction, so their bullets stay on the page edge', () => {
    const screen = renderIn('en', <AboutPage />)
    for (const id of ['tuhfa', 'jazariyya'] as const) {
      const link = screen.getByRole('link', { name: getMatnMeta(id).title })
      expect(link).toHaveAttribute('lang', 'ar')
      expect(link.closest('li')).not.toHaveAttribute('dir')
    }
  })

  it('recomputes the report link for the current route, on the About page', () => {
    window.location.hash = '#/progress'
    const screen = renderIn('en', <AboutPage />)
    const link = screen.getByRole('link', { name: 'Report an issue' }).getAttribute('href')!
    expect(decodeURIComponent(link)).toContain('Page: /progress')
    expect(decodeURIComponent(link)).toContain('Platform: web')
  })

  it('has the report and contact links in the last card, in both languages', () => {
    for (const locale of ['ar', 'en'] as const) {
      const screen = renderIn(locale, <AboutPage />)
      const report = screen.getByRole('link', { name: ui.reportIssue[locale] })
      expect(report.getAttribute('href')).toMatch(/^https:\/\/github\.com\/MuhammadMoustafa\/tajweed\/issues\/new\?title=/)
      expect(report.getAttribute('target')).toBe('_blank')
      expect(report.getAttribute('rel')).toBe('noopener noreferrer')
      expect(screen.getByRole('link', { name: ui.githubProfile[locale] }).getAttribute('href')).toBe(
        'https://github.com/MuhammadMoustafa',
      )
      expect(screen.getByRole('link', { name: ui.sourceCode[locale] }).getAttribute('href')).toBe(
        'https://github.com/MuhammadMoustafa/tajweed',
      )
    }
  })

  it('is reached from the header and titles the page', async () => {
    const screen = renderIn('en', <App />)
    act(() => {
      window.location.hash = '#/about'
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(await screen.findByRole('heading', { level: 2, name: 'About' })).toBeInTheDocument()
    expect(document.title).toContain('About')
  })
})
