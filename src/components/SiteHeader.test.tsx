import { render, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LocaleProvider } from '../i18n/LocaleProvider'
import { ui } from '../i18n/ui'
import type { Route } from '../useHashRoute'
import { SiteHeader } from './SiteHeader'

const platform = vi.hoisted(() => ({ value: 'android' }))
vi.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: () => platform.value },
  registerPlugin: () => ({}),
}))

function renderHeader(locale: 'ar' | 'en', route: Route = { page: 'home' }) {
  localStorage.setItem('tajweed.locale', locale)
  const { container } = render(
    <LocaleProvider>
      <SiteHeader route={route} />
    </LocaleProvider>,
  )
  return { container, screen: within(container) }
}

const navLinks = (screen: ReturnType<typeof renderHeader>['screen']) =>
  within(screen.getByRole('navigation')).getAllByRole('link')

beforeEach(() => {
  platform.value = 'android'
})

afterEach(() => {
  localStorage.clear()
})

describe('SiteHeader navigation', () => {
  it.each(['en', 'ar'] as const)('has four links in two rows, in order, with their hrefs (%s)', (locale) => {
    const { screen } = renderHeader(locale)
    const links = navLinks(screen)
    expect(links.map((a) => a.textContent)).toEqual([
      ui.lessons[locale],
      ui.lettersTitle[locale],
      ui.progressTitle[locale],
      ui.aboutTitle[locale],
    ])
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['#/', '#/letters', '#/progress', '#/about'])
    expect(screen.getByRole('navigation', { name: ui.siteNav[locale] })).toBeInTheDocument()
    // Row 1 holds the home link and the language button; row 2 is the navigation.
    expect(screen.getByRole('link', { name: ui.appTitle[locale] })).toHaveAttribute('href', '#/')
    expect(screen.getByRole('button', { name: ui.switchLanguage[locale] })).toBeInTheDocument()
  })

  it('shows the logo by a relative path, decorative, and no tagline', () => {
    const { container } = renderHeader('en')
    expect(container.querySelector('img.brand-logo')).toHaveAttribute('src', './icon.svg')
    expect(container.querySelector('img.brand-logo')).toHaveAttribute('alt', '')
    expect(container).not.toHaveTextContent('one step at a time')
  })

  it.each([
    ['home', { page: 'home' } as Route, 'Lessons'],
    ['a lesson', { page: 'lesson', id: 'foundations' } as Route, 'Lessons'],
    ['a quiz', { page: 'quiz', id: 'foundations' } as Route, 'Lessons'],
    ['the letters page', { page: 'letters' } as Route, 'Letters'],
    ['a letter card', { page: 'letter', id: 'qaf' } as Route, 'Letters'],
    ['progress', { page: 'progress' } as Route, 'Progress'],
    ['about', { page: 'about' } as Route, 'About'],
  ])('marks only the current section on %s with aria-current', (_name, route, current) => {
    const { screen } = renderHeader('en', route)
    const marked = navLinks(screen).filter((a) => a.getAttribute('aria-current') === 'page')
    expect(marked.map((a) => a.textContent)).toEqual([current])
  })
})
