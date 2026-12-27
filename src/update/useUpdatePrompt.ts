import { useMemo, useSyncExternalStore } from 'react'
import { APP_VERSION } from './appVersion'
import { releaseFromStored, storedDismissalText, storedReleaseText, subscribeUpdate, type Release } from './check'
import { isAndroidApp } from './platform'
import { updateTransfer, type UpdateTransfer } from './transfer'

/**
 * The newer release the APK has found, and whether the banner shows it. The banner shows while the
 * release is not put off with Later, and again when a step needs the person (needs-permission, failed).
 * Otherwise the header's Update button offers it. Always no release in a browser, the PWA and iOS.
 */
export function useUpdatePrompt(transfer: UpdateTransfer = updateTransfer): { release?: Release; showBanner: boolean } {
  const stored = useSyncExternalStore(subscribeUpdate, storedReleaseText)
  const dismissed = useSyncExternalStore(subscribeUpdate, storedDismissalText)
  const { phase } = useSyncExternalStore(transfer.subscribe, transfer.getState)
  const release = useMemo(() => (isAndroidApp() ? releaseFromStored(stored, APP_VERSION) : undefined), [stored])
  if (!release) return { showBanner: false }
  const needsPerson = phase === 'needs-permission' || phase === 'failed'
  return { release, showBanner: dismissed !== release.version || needsPerson }
}
