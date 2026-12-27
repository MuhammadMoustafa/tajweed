import { act, render, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LocaleProvider } from '../i18n/LocaleProvider'
import { ui } from '../i18n/ui'
import type { Route } from '../useHashRoute'
import { APP_VERSION } from '../update/appVersion'
import { checkForUpdate } from '../update/check'
import { LATEST_RELEASE_API } from '../update/releases'
import { SiteHeader } from './SiteHeader'

const platform = vi.hoisted(() => ({ value: 'android' }))
vi.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: () => platform.value },
  registerPlugin: () => ({}),
}))

const NEWER = '99.0.0'
const KNOWN_KEY = 'tajweed.update.known'
const DISMISSED_KEY = 'tajweed.update.dismissed'

function renderHeader(locale: 'ar' | 'en', route: Route = { page: 'home' }) {
  localStorage.setItem('tajweed.locale', locale)
  const { container, unmount } = render(
    <LocaleProvider>
      <SiteHeader route={route} />
    </LocaleProvider>,
  )
  return { container, screen: within(container), unmount }
}

const navLinks = (screen: ReturnType<typeof renderHeader>['screen']) =>
  within(screen.getByRole('navigation')).getAllByRole('link')

beforeEach(() => {
  platform.value = 'android'
})

afterEach(() => {
  vi.unstubAllGlobals()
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

describe('the About tab dot (APK only)', () => {
  const aboutLink = (screen: ReturnType<typeof renderHeader>['screen'], locale: 'ar' | 'en') =>
    screen.getByRole('link', { name: new RegExp(`${ui.aboutTitle[locale]}.*${ui.newerVersionDot[locale]}`) })

  it.each(['en', 'ar'] as const)('shows a dot labelled for screen readers when a newer version is known (%s)', (locale) => {
    localStorage.setItem(KNOWN_KEY, NEWER)
    const { container, screen } = renderHeader(locale)
    expect(aboutLink(screen, locale).querySelector('.update-dot')).toBeInTheDocument()
    expect(container.querySelectorAll('.update-dot')).toHaveLength(1)
  })

  it('still shows it after "Later" hid the banner', () => {
    localStorage.setItem(KNOWN_KEY, NEWER)
    localStorage.setItem(DISMISSED_KEY, NEWER)
    const { screen } = renderHeader('en')
    expect(aboutLink(screen, 'en')).toBeInTheDocument()
  })

  it('shows no dot for the running version or an older one', () => {
    localStorage.setItem(KNOWN_KEY, APP_VERSION)
    const same = renderHeader('en')
    expect(same.container.querySelector('.update-dot')).toBeNull()
    same.unmount()
    localStorage.setItem(KNOWN_KEY, '0.0.1')
    const older = renderHeader('en')
    expect(older.container.querySelector('.update-dot')).toBeNull()
  })

  it.each(['web', 'ios'])('never shows it on %s, even with a stored newer version', (name) => {
    platform.value = name
    localStorage.setItem(KNOWN_KEY, NEWER)
    const { container } = renderHeader('en')
    expect(container.querySelector('.update-dot')).toBeNull()
  })

  it('appears as soon as a check finds a newer release, and never before', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        tag_name: `v${NEWER}`,
        html_url: `https://github.com/MuhammadMoustafa/tajweed/releases/tag/v${NEWER}`,
        assets: [],
      }),
    }))
    vi.stubGlobal('fetch', fetchMock)
    const { container } = renderHeader('en')
    expect(container.querySelector('.update-dot')).toBeNull()
    await act(async () => {
      await checkForUpdate(APP_VERSION, { storage: localStorage })
    })
    expect(fetchMock).toHaveBeenCalledWith(LATEST_RELEASE_API, expect.anything())
    expect(container.querySelector('.update-dot')).toBeInTheDocument()
  })
})
