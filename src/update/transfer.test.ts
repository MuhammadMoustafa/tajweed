import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { APK_ASSET_NAME, releaseApkUrl, REPO } from './releases'
import { fakeBridge, installable } from '../test/updateBridge'
import { createTransfer } from './transfer'

const release = installable('0.3.0')

/** A transfer whose download is finished and checked. */
async function readyTransfer(overrides: Parameters<typeof fakeBridge>[0] = {}) {
  const bridge = fakeBridge(overrides)
  const transfer = createTransfer(bridge)
  await transfer.offer(release)
  expect(transfer.getState().phase).toBe('ready')
  return { bridge, transfer }
}

describe('download', () => {
  it('starts by itself on an unmetered network, giving the plugin only version, size and digest', async () => {
    const { bridge, transfer } = await readyTransfer()
    expect(bridge.download.mock.calls).toEqual([[{ version: '0.3.0', ...release.apk }]])
    await transfer.offer({ ...release }) // a second place showing the same release
    expect(bridge.download).toHaveBeenCalledTimes(1)
  })

  it('waits for the user on a metered network', async () => {
    const bridge = fakeBridge({ status: async () => ({ metered: true, canInstall: true }) })
    const transfer = createTransfer(bridge)
    await transfer.offer(release)
    expect(transfer.getState().phase).toBe('idle')
    expect(bridge.download).not.toHaveBeenCalled()
    await transfer.download()
    expect(transfer.getState().phase).toBe('ready')
  })

  it('counts a network it cannot ask about as metered', async () => {
    const bridge = fakeBridge({ status: async () => Promise.reject(new Error('no service')) })
    const transfer = createTransfer(bridge)
    await transfer.offer(release)
    expect(transfer.getState().phase).toBe('idle')
    expect(bridge.download).not.toHaveBeenCalled()
  })

  it('shows the bytes received, and tells subscribers', async () => {
    const bridge = fakeBridge({ download: () => new Promise(() => {}) })
    const transfer = createTransfer(bridge)
    const changed = vi.fn()
    const unsubscribe = transfer.subscribe(changed)
    void transfer.offer(release)
    await vi.waitFor(() => expect(bridge.addListener).toHaveBeenCalled())
    changed.mockClear()
    bridge.progress(1234)
    expect(transfer.getState()).toEqual({ phase: 'downloading', bytes: 1234 })
    expect(changed).toHaveBeenCalledTimes(1)
    unsubscribe()
    bridge.progress(2345)
    expect(changed).toHaveBeenCalledTimes(1)
  })

  it('a failed download or check cannot be installed, and can be tried again', async () => {
    const download = vi.fn().mockRejectedValueOnce(new Error('failed: size or digest')).mockResolvedValue(undefined)
    const bridge = fakeBridge({ download })
    const transfer = createTransfer(bridge)
    await transfer.offer(release)
    expect(transfer.getState().phase).toBe('failed')
    await transfer.install()
    expect(bridge.install).not.toHaveBeenCalled()
    await transfer.download()
    expect(transfer.getState().phase).toBe('ready')
  })

  it('a cancel deletes the file, does not restart by itself, and ignores the late answer', async () => {
    let finish = () => {}
    const bridge = fakeBridge({ download: () => new Promise<void>((resolve) => (finish = resolve)) })
    const transfer = createTransfer(bridge)
    const offered = transfer.offer(release)
    await vi.waitFor(() => expect(bridge.download).toHaveBeenCalled())
    transfer.cancel()
    expect(bridge.cancel).toHaveBeenCalledTimes(1)
    finish()
    await offered
    expect(transfer.getState().phase).toBe('idle')
    await transfer.offer(release)
    expect(bridge.download).toHaveBeenCalledTimes(1)
  })

  it('a newer release replaces the one before it', async () => {
    const { bridge, transfer } = await readyTransfer()
    await transfer.offer(installable('0.4.0'))
    expect(bridge.download).toHaveBeenLastCalledWith(expect.objectContaining({ version: '0.4.0' }))
  })
})

describe('install', () => {
  it('opens the installer when installs are allowed', async () => {
    const { bridge, transfer } = await readyTransfer()
    await transfer.install()
    expect(bridge.install).toHaveBeenCalledTimes(1)
    expect(bridge.openInstallSettings).not.toHaveBeenCalled()
    expect(transfer.getState().phase).toBe('installing')
  })

  it('asks for the permission first, and installs once it is given', async () => {
    const { bridge, transfer } = await readyTransfer({
      status: vi
        .fn()
        .mockResolvedValueOnce({ metered: false, canInstall: false }) // the offer's network question
        .mockResolvedValueOnce({ metered: false, canInstall: false })
        .mockResolvedValue({ metered: false, canInstall: true }),
    })
    await transfer.install()
    expect(transfer.getState().phase).toBe('needs-permission')
    expect(bridge.install).not.toHaveBeenCalled()
    await transfer.allowInstall()
    expect(bridge.install).toHaveBeenCalledTimes(1)
  })

  it('keeps explaining when the user comes back without allowing it', async () => {
    const { bridge, transfer } = await readyTransfer({
      status: async () => ({ metered: false, canInstall: false }),
      openInstallSettings: async () => ({ canInstall: false }),
    })
    await transfer.install()
    await transfer.allowInstall()
    expect(transfer.getState().phase).toBe('needs-permission')
    expect(bridge.install).not.toHaveBeenCalled()
  })

  it('a phone without that setting ends in failed, with the browser link', async () => {
    const { transfer } = await readyTransfer({
      status: async () => ({ metered: false, canInstall: false }),
      openInstallSettings: async () => Promise.reject(new Error('no such screen')),
    })
    await transfer.install()
    await transfer.allowInstall()
    expect(transfer.getState().phase).toBe('failed')
  })

  it.each([
    ['declined', async () => ({ installed: false })],
    ['refused by the plugin', async () => Promise.reject(new Error('no checked update'))],
  ])('an install that is %s can be tried again', async (_, install) => {
    const { bridge, transfer } = await readyTransfer({ install })
    await transfer.install()
    expect(transfer.getState().phase).toBe('failed')
    await transfer.download()
    expect(bridge.download).toHaveBeenCalledTimes(2)
    expect(transfer.getState().phase).toBe('ready')
  })

  it('leaves the file alone while Android has it', async () => {
    const { bridge, transfer } = await readyTransfer({ install: () => new Promise(() => {}) })
    void transfer.install()
    transfer.cancel()
    await transfer.offer(installable('0.4.0'))
    expect(bridge.cancel).not.toHaveBeenCalled()
    expect(bridge.download).toHaveBeenCalledTimes(1)
    expect(transfer.getState().phase).toBe('installing')
  })
})

describe('updateNow (the header button: one tap downloads and installs)', () => {
  const metered = { status: async () => ({ metered: true, canInstall: true }) }

  it('downloads when needed, then opens the installer, on the one tap', async () => {
    const bridge = fakeBridge(metered)
    const transfer = createTransfer(bridge)
    await transfer.updateNow(release)
    expect(bridge.download).toHaveBeenCalledTimes(1)
    expect(bridge.install).toHaveBeenCalledTimes(1)
    expect(transfer.getState().phase).toBe('installing')
  })

  it('goes straight to the installer when the file is already ready', async () => {
    const { bridge, transfer } = await readyTransfer()
    await transfer.updateNow(release)
    expect(bridge.download).toHaveBeenCalledTimes(1)
    expect(bridge.install).toHaveBeenCalledTimes(1)
  })

  it('does not start a second download while one runs', async () => {
    const bridge = fakeBridge({ ...metered, download: () => new Promise(() => {}) })
    const transfer = createTransfer(bridge)
    void transfer.updateNow(release)
    await vi.waitFor(() => expect(transfer.getState().phase).toBe('downloading'))
    await transfer.updateNow(release)
    await transfer.download()
    expect(bridge.download).toHaveBeenCalledTimes(1)
    expect(bridge.install).not.toHaveBeenCalled()
  })

  it('leaves a needs-permission step to the banner: no installer, the phase says why', async () => {
    const bridge = fakeBridge({ ...metered, status: async () => ({ metered: true, canInstall: false }) })
    const transfer = createTransfer(bridge)
    await transfer.updateNow(release)
    expect(bridge.install).not.toHaveBeenCalled()
    expect(transfer.getState().phase).toBe('needs-permission')
  })

  it('a failed download ends in failed, never in the installer', async () => {
    const bridge = fakeBridge({ ...metered, download: async () => Promise.reject(new Error('size or digest')) })
    const transfer = createTransfer(bridge)
    await transfer.updateNow(release)
    expect(bridge.install).not.toHaveBeenCalled()
    expect(transfer.getState().phase).toBe('failed')
  })
})

describe('the native side', () => {
  const android = (path: string) => readFileSync(new URL(`../../android/app/src/main/${path}`, import.meta.url), 'utf8')

  it('downloads from the same repo and asset as the check', () => {
    const java = android('java/com/muhammadmoustafa/tajweed/UpdateDownload.java')
    expect(java).toContain(`REPO = "${REPO}"`)
    expect(java).toContain(`ASSET = "${APK_ASSET_NAME}"`)
    expect(java).toContain('"https://github.com/" + REPO + "/releases/download/v" + version + "/" + ASSET')
    expect(releaseApkUrl('1.2.3')).toBe(`https://github.com/${REPO}/releases/download/v1.2.3/${APK_ASSET_NAME}`)
  })

  it('shares only the update folder', () => {
    const shared = android('res/xml/file_paths.xml').match(/<[a-z-]+-path [^>]*>/g)
    expect(shared).toEqual(['<files-path name="updates" path="updates/" />'])
  })
})
