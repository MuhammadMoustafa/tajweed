import { useSyncExternalStore } from 'react'
import { useLocale } from '../i18n/LocaleProvider'
import { ui } from '../i18n/ui'
import { browserStorage, clearDismissal } from './check'
import { isInstallable, updateTransfer, type UpdateTransfer } from './transfer'
import { useUpdatePrompt } from './useUpdatePrompt'

/**
 * The header's Update button, beside the language button, while the release is put off with Later
 * (the banner is hidden). One tap downloads when needed and opens Android's installer; while the
 * download or the install runs it says so and cannot start a second one. Without a checked digest
 * (only a browser link), the tap brings the banner back with that link. Renders nothing in a browser,
 * the PWA or the iOS app, and when no newer release is known.
 */
export function UpdateButton({ transfer = updateTransfer }: { transfer?: UpdateTransfer }) {
  const { t } = useLocale()
  const { release, showBanner } = useUpdatePrompt(transfer)
  const { phase } = useSyncExternalStore(transfer.subscribe, transfer.getState)
  if (!release || showBanner) return null

  const busy = phase === 'downloading' || phase === 'installing'
  const label = phase === 'installing' ? ui.updateButtonInstalling : phase === 'downloading' ? ui.updateButtonDownloading : ui.updateButton
  const onClick = () => {
    if (!isInstallable(release)) clearDismissal(browserStorage())
    else void transfer.updateNow(release)
  }

  return (
    <button type="button" className="update-button" onClick={onClick} disabled={busy}>
      {!busy && <span className="update-button-dot" aria-hidden="true" />}
      {t(label)}
    </button>
  )
}
