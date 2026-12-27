import { act, fireEvent, render, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LocaleProvider } from '../i18n/LocaleProvider'
import { ui } from '../i18n/ui'
import { rememberRelease, type Release } from './check'
import { fakeBridge, installable } from '../test/updateBridge'
import { createTransfer } from './transfer'
import { UpdateBanner } from './UpdateBanner'
import { UpdateButton } from './UpdateButton'

const platform = vi.hoisted(() => ({ value: 'android' }))
vi.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: () => platform.value },
  registerPlugin: () => ({}),
}))

const APK_URL = 'https://github.com/MuhammadMoustafa/tajweed/releases/download/v99.0.0/tajweed.apk'
const DISMISSED_KEY = 'tajweed.update.dismissed'
const LAST_CHECK_KEY = 'tajweed.update.lastCheck'
const RELEASE_KEY = 'tajweed.update.release'

const release = installable('99.0.0')
/** A release GitHub gave no size or digest for: only the browser link. */
const browserOnly: Release = { version: '99.0.0', downloadUrl: APK_URL }

const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({}) }))

/** The banner and the button over one transfer, with a metered network (no download by itself). */
function renderPrompt(bridge: ReturnType<typeof fakeBridge>, locale: 'ar' | 'en' = 'en') {
  localStorage.setItem('tajweed.locale', locale)
  // A check made just now: the banner's startup check makes no request in these tests.
  localStorage.setItem(LAST_CHECK_KEY, String(Date.now()))
  const transfer = createTransfer(bridge)
  const view = render(
    <LocaleProvider>
      <UpdateBanner transfer={transfer} />
      <UpdateButton transfer={transfer} />
    </LocaleProvider>,
  )
  return { ...view, screen: within(view.container), transfer }
}

const updateButton = (screen: ReturnType<typeof renderPrompt>['screen'], name = 'Update') =>
  screen.queryByRole('button', { name })

async function tap(button: HTMLElement) {
  await act(async () => {
    fireEvent.click(button)
  })
}

beforeEach(() => {
  platform.value = 'android'
  fetchMock.mockClear()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('the header Update button', () => {
  it.each([
    ['en', 'Update', 'Later'],
    ['ar', ui.updateButton.ar, ui.updateLater.ar],
  ] as const)('shows only after Later hid the banner (%s)', async (locale, update, later) => {
    rememberRelease(release, localStorage)
    const { screen } = renderPrompt(fakeBridge({ status: async () => ({ metered: true, canInstall: true }) }), locale)
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(updateButton(screen, update)).toBeNull()
    await tap(screen.getByRole('button', { name: later }))
    expect(screen.queryByRole('status')).toBeNull()
    expect(updateButton(screen, update)).toBeInTheDocument()
    expect(localStorage.getItem(DISMISSED_KEY)).toBe('99.0.0')
  })

  it('shows nothing when no newer release is stored', () => {
    const { screen } = renderPrompt(fakeBridge())
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('still offers a release put off before a restart, with no request, and drops a tampered one', () => {
    rememberRelease(release, localStorage)
    localStorage.setItem(DISMISSED_KEY, '99.0.0')
    const first = renderPrompt(fakeBridge({ status: async () => ({ metered: true, canInstall: true }) }))
    expect(updateButton(first.screen)).toBeInTheDocument()
    first.unmount()

    // The next start: the same stored release, a new transfer, and still no request.
    const restarted = renderPrompt(fakeBridge({ status: async () => ({ metered: true, canInstall: true }) }))
    expect(updateButton(restarted.screen)).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
    restarted.unmount()

    localStorage.setItem(RELEASE_KEY, JSON.stringify({ tag_name: 'v99.0.0', html_url: 'https://example.invalid/x', assets: [] }))
    const tampered = renderPrompt(fakeBridge())
    expect(updateButton(tampered.screen)).toBeNull()
  })

  it.each(['web', 'ios'])('never shows on %s, even with a stored release put off, and never calls the API', (name) => {
    platform.value = name
    rememberRelease(release, localStorage)
    localStorage.setItem(DISMISSED_KEY, '99.0.0')
    const { screen } = renderPrompt(fakeBridge())
    expect(screen.queryByRole('button')).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('one tap downloads when needed and opens the installer, with no second tap', async () => {
    rememberRelease(release, localStorage)
    localStorage.setItem(DISMISSED_KEY, '99.0.0')
    const bridge = fakeBridge({ status: async () => ({ metered: true, canInstall: true }) })
    const { screen } = renderPrompt(bridge)
    await tap(updateButton(screen)!)
    await waitFor(() => expect(bridge.install).toHaveBeenCalledTimes(1))
    expect(bridge.download).toHaveBeenCalledTimes(1)
    expect(bridge.download).toHaveBeenCalledWith({ version: '99.0.0', ...release.apk })
  })

  it('while downloading it says so and starts no second download', async () => {
    rememberRelease(release, localStorage)
    localStorage.setItem(DISMISSED_KEY, '99.0.0')
    const bridge = fakeBridge({
      status: async () => ({ metered: true, canInstall: true }),
      download: () => new Promise(() => {}),
    })
    const { screen } = renderPrompt(bridge)
    await tap(updateButton(screen)!)
    const busy = updateButton(screen, ui.updateButtonDownloading.en)!
    expect(busy).toBeDisabled()
    await tap(busy)
    expect(bridge.download).toHaveBeenCalledTimes(1)
    expect(bridge.install).not.toHaveBeenCalled()
  })

  it('a step that needs the person brings the banner back; its Later hides it and leaves the button', async () => {
    rememberRelease(release, localStorage)
    localStorage.setItem(DISMISSED_KEY, '99.0.0')
    const bridge = fakeBridge({ status: async () => ({ metered: true, canInstall: false }) })
    const { screen } = renderPrompt(bridge)
    await tap(updateButton(screen)!)
    expect(bridge.install).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: ui.updateOpenSetting.en })).toBeInTheDocument()
    await tap(screen.getByRole('button', { name: 'Later' }))
    expect(screen.queryByRole('status')).toBeNull()
    expect(updateButton(screen)).toBeInTheDocument()
  })

  it('a failed download brings the banner back with its retry', async () => {
    rememberRelease(release, localStorage)
    localStorage.setItem(DISMISSED_KEY, '99.0.0')
    const bridge = fakeBridge({
      status: async () => ({ metered: true, canInstall: true }),
      download: async () => Promise.reject(new Error('size or digest')),
    })
    const { screen } = renderPrompt(bridge)
    await tap(updateButton(screen)!)
    expect(screen.getByRole('status')).toHaveTextContent(ui.updateFailed.en)
    expect(screen.getByRole('button', { name: ui.retry.en })).toBeInTheDocument()
    expect(bridge.install).not.toHaveBeenCalled()
  })

  it('without a checked digest, the tap brings the banner back with the browser link, and never installs', async () => {
    rememberRelease(browserOnly, localStorage)
    localStorage.setItem(DISMISSED_KEY, '99.0.0')
    const bridge = fakeBridge({ status: async () => ({ metered: true, canInstall: true }) })
    const { screen } = renderPrompt(bridge)
    await tap(updateButton(screen)!)
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: ui.updateDownload.en })).toHaveAttribute('href', APK_URL)
    expect(bridge.download).not.toHaveBeenCalled()
    expect(bridge.install).not.toHaveBeenCalled()
  })
})
