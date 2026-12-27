/**
 * The APK's own update: download, check and install, through the native plugin
 * (android/app/src/main/java/com/muhammadmoustafa/tajweed/UpdatePlugin.java), which decides what may
 * be downloaded and installed. One store for the app's lifetime, so the banner and the About page
 * show the same download. Only the Android APK reaches it (src/update/platform.ts).
 */
import { registerPlugin } from '@capacitor/core'
import type { PublishedApk, Release } from './check'

/** The native plugin's calls. */
export interface UpdateBridge {
  status(): Promise<{ metered: boolean; canInstall: boolean }>
  /** Resolves once the file is downloaded and its size, digest, package and version are checked. */
  download(apk: { version: string } & PublishedApk): Promise<void>
  /** Stops the download and deletes the file. */
  cancel(): Promise<void>
  /** Opens Android's "install unknown apps" setting; resolves when the person comes back. */
  openInstallSettings(): Promise<{ canInstall: boolean }>
  /** Opens Android's installer on the checked file; `installed: false` when declined. */
  install(): Promise<{ installed: boolean }>
  addListener(event: 'progress', listener: (progress: { bytes: number }) => void): Promise<unknown>
}

export interface TransferState {
  phase: 'idle' | 'downloading' | 'ready' | 'needs-permission' | 'installing' | 'failed'
  /** Received so far, while downloading. */
  bytes: number
}

/** A release the app can check, so can install itself. */
export type Installable = Release & { apk: PublishedApk }

export const isInstallable = (release: Release): release is Installable => release.apk !== undefined

export function createTransfer(bridge: UpdateBridge) {
  let state: TransferState = { phase: 'idle', bytes: 0 }
  let release: Installable | undefined
  /** Counts the actions begun: the answer to an earlier one is ignored. */
  let action = 0
  let listening = false
  const listeners = new Set<() => void>()

  const show = (phase: TransferState['phase'], bytes = 0) => {
    state = { phase, bytes }
    listeners.forEach((listener) => listener())
  }

  /** Shows `start`, then the phase the work ends in; a rejection ends in `failed`. */
  const run = async (start: TransferState['phase'], work: () => Promise<TransferState['phase']>) => {
    const mine = ++action
    show(start)
    const end = await work().catch(() => 'failed' as const)
    if (mine === action) show(end)
  }

  const listenOnce = () => {
    if (listening) return
    listening = true
    bridge
      .addListener('progress', ({ bytes }) => {
        if (state.phase === 'downloading') show('downloading', bytes)
      })
      .catch(() => {
        listening = false // the download works without a moving bar
      })
  }

  const download = ({ version, apk }: Installable) =>
    run('downloading', async () => {
      listenOnce()
      await bridge.download({ version, ...apk })
      return 'ready'
    })

  const install = () =>
    run('installing', async () => {
      if (!(await bridge.status()).canInstall) return 'needs-permission'
      // On success Android replaces and ends this app, so an answer normally means it was declined.
      return (await bridge.install()).installed ? 'installing' : 'failed'
    })

  return {
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    getState: () => state,

    /** Takes a found release. On an unmetered network its download starts by itself, once. */
    async offer(found: Installable) {
      if (state.phase === 'installing') return
      if (release?.version === found.version && release.apk.sha256 === found.apk.sha256) return
      release = found
      const mine = ++action
      show('idle')
      // A network that cannot be asked about counts as metered.
      const metered = await bridge.status().then(
        (status) => status.metered !== false,
        () => true,
      )
      if (!metered && mine === action) await download(found)
    },

    /** The user's Download or Try again, on any network. */
    async download() {
      if (release && (state.phase === 'idle' || state.phase === 'failed')) await download(release)
    },

    /**
     * The header's Update, on one tap: downloads when needed (never a second download while one runs),
     * then opens the installer. Each step ends where the banner's steps would, so a step that needs the
     * person leaves it to them.
     */
    async updateNow(found: Installable) {
      if (state.phase === 'downloading' || state.phase === 'installing') return
      if (!release || release.version !== found.version || release.apk.sha256 !== found.apk.sha256) {
        release = found
        show('idle')
      }
      if (state.phase === 'idle' || state.phase === 'failed') await download(found)
      if (state.phase === 'ready') await install()
    },

    async install() {
      if (state.phase === 'ready') await install()
    },

    /** Opens the setting, and goes on to install once it is allowed. */
    async allowInstall() {
      if (state.phase !== 'needs-permission') return
      const mine = ++action
      const answer = await bridge.openInstallSettings().catch(() => undefined)
      if (mine !== action) return
      if (!answer) show('failed')
      else if (answer.canInstall) await install()
    },

    /** Stops the download, or drops a finished one, and deletes its file. */
    cancel() {
      if (!release || state.phase === 'installing') return
      action++
      show('idle')
      // Nothing to tell the user: the plugin checks or deletes a leftover file before any use.
      bridge.cancel().catch(() => {})
    },
  }
}

export type UpdateTransfer = ReturnType<typeof createTransfer>

/** The app's one transfer. */
export const updateTransfer = createTransfer(registerPlugin<UpdateBridge>('Update'))
