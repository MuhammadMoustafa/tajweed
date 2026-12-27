import { act, fireEvent, render, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { LocaleProvider } from '../i18n/LocaleProvider'
import { releaseApkUrl } from './releases'
import { fakeBridge, installable } from '../test/updateBridge'
import { createTransfer } from './transfer'
import { UpdateInstall } from './UpdateInstall'

const release = installable('0.3.0')

async function renderInstall(locale: 'ar' | 'en', overrides: Parameters<typeof fakeBridge>[0] = {}) {
  localStorage.setItem('tajweed.locale', locale)
  const bridge = fakeBridge(overrides)
  const { container } = render(
    <LocaleProvider>
      <UpdateInstall release={release} transfer={createTransfer(bridge)} />
    </LocaleProvider>,
  )
  await act(async () => {})
  const screen = within(container)
  const click = (name: string) => act(async () => void fireEvent.click(screen.getByRole('button', { name })))
  return { bridge, container, screen, click }
}

afterEach(() => localStorage.clear())

describe('UpdateInstall', () => {
  it('shows progress with Cancel, then Download again', async () => {
    const { bridge, screen, click } = await renderInstall('en', { download: () => new Promise(() => {}) })
    act(() => bridge.progress(1000))
    const bar = screen.getByRole('progressbar', { name: 'Downloading the update…' })
    expect(bar).toHaveAttribute('value', '1000')
    expect(bar).toHaveAttribute('max', '4000')
    await click('Cancel')
    expect(bridge.cancel).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('progressbar')).toBeNull()
    expect(screen.getByRole('button', { name: 'Download' })).toBeInTheDocument()
  })

  it.each([
    ['en', 'ltr', 'Install', 'Open the setting', 'Allow from this source'],
    ['ar', 'rtl', 'تثبيت', 'فتح الإعداد', 'السماح من هذا المصدر'],
  ] as const)('in %s, explains the permission before opening its setting', async (locale, dir, install, open, explained) => {
    const { bridge, container, click } = await renderInstall(locale, {
      status: async () => ({ metered: false, canInstall: false }),
      openInstallSettings: async () => ({ canInstall: false }),
    })
    expect(document.documentElement).toHaveAttribute('dir', dir)
    await click(install)
    expect(container).toHaveTextContent(explained)
    expect(bridge.openInstallSettings).not.toHaveBeenCalled()
    await click(open)
    expect(bridge.openInstallSettings).toHaveBeenCalledTimes(1)
    expect(bridge.install).not.toHaveBeenCalled()
  })

  it.each([
    ['en', 'The update was not installed.', 'Try again', 'Download in the browser'],
    ['ar', 'لم يُثبَّت التحديث.', 'إعادة المحاولة', 'التنزيل بالمتصفّح'],
  ] as const)('in %s, a failed check offers a retry and the browser link, never Install', async (locale, message, retry, link) => {
    const { bridge, container, screen, click } = await renderInstall(locale, {
      download: async () => Promise.reject(new Error('failed: size or digest')),
    })
    expect(container).toHaveTextContent(message)
    expect(screen.getByRole('link', { name: link })).toHaveAttribute('href', releaseApkUrl('0.3.0'))
    expect(screen.getAllByRole('button')).toHaveLength(1)
    await click(retry)
    expect(bridge.download).toHaveBeenCalledTimes(2)
  })

  it('says where to go on once the installer is open', async () => {
    const { container, click } = await renderInstall('en')
    await click('Install')
    expect(container).toHaveTextContent("Finish the installation in Android's window.")
  })
})
