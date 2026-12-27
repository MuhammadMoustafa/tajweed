import { useEffect } from 'react'
import { useLocale } from '../i18n/LocaleProvider'
import { formatTemplate, ui } from '../i18n/ui'
import { APP_VERSION } from './appVersion'
import { browserStorage, dismissVersion, startupUpdateCheck } from './check'
import { isAndroidApp } from './platform'
import { updateTransfer, type UpdateTransfer } from './transfer'
import { UpdateInstall } from './UpdateInstall'
import { useUpdatePrompt } from './useUpdatePrompt'

/**
 * "A new version is available" with its install (UpdateInstall) and Later, in the Android APK only, while
 * the release is not put off with Later (useUpdatePrompt), or while a step needs the person. The daily
 * check (startupUpdateCheck) finds the release; the header's Update button takes over after Later.
 * Renders nothing in a browser, the PWA or the iOS app, and nothing while offline or on any error.
 */
export function UpdateBanner({ transfer = updateTransfer }: { transfer?: UpdateTransfer }) {
  const { locale, t } = useLocale()
  const { release, showBanner } = useUpdatePrompt(transfer)

  useEffect(() => {
    if (!isAndroidApp()) return
    void startupUpdateCheck(APP_VERSION, { storage: browserStorage() })
  }, [])

  if (!release || !showBanner) return null

  const later = () => {
    transfer.cancel()
    dismissVersion(release.version, browserStorage())
  }

  return (
    <div className="update-banner" role="status">
      <p>{formatTemplate(locale, ui.updateAvailable, { version: release.version })}</p>
      <div className="update-banner-actions">
        <UpdateInstall release={release} transfer={transfer} />
        <button type="button" className="update-later" onClick={later}>
          {t(ui.updateLater)}
        </button>
      </div>
    </div>
  )
}
