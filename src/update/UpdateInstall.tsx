import { useEffect, useSyncExternalStore } from 'react'
import { useLocale } from '../i18n/LocaleProvider'
import { ui } from '../i18n/ui'
import type { Release } from './check'
import { DownloadLink } from './DownloadLink'
import { isInstallable, updateTransfer, type Installable, type UpdateTransfer } from './transfer'

/**
 * Downloads and installs a found release inside the APK, or gives the browser link when the release
 * has no digest to check the file against.
 */
export function UpdateInstall({ release, transfer = updateTransfer }: { release: Release; transfer?: UpdateTransfer }) {
  return isInstallable(release) ? (
    <InstallSteps release={release} transfer={transfer} />
  ) : (
    <DownloadLink url={release.downloadUrl} />
  )
}

function InstallSteps({ release, transfer }: { release: Installable; transfer: UpdateTransfer }) {
  const { t } = useLocale()
  const { phase, bytes } = useSyncExternalStore(transfer.subscribe, transfer.getState)

  // The store ignores a release it already has: a re-render, or a second place showing it, is fine.
  useEffect(() => void transfer.offer(release), [transfer, release])

  return (
    <div className="update-install" data-phase={phase}>
      {phase === 'idle' && (
        <button type="button" onClick={() => void transfer.download()}>
          {t(ui.updateDownload)}
        </button>
      )}
      {phase === 'downloading' && (
        <>
          <p>{t(ui.updateDownloading)}</p>
          <progress aria-label={t(ui.updateDownloading)} value={bytes} max={release.apk.size} />
          <button type="button" onClick={transfer.cancel}>
            {t(ui.cancel)}
          </button>
        </>
      )}
      {phase === 'ready' && (
        <button type="button" onClick={() => void transfer.install()}>
          {t(ui.updateInstall)}
        </button>
      )}
      {phase === 'needs-permission' && (
        <>
          <p>{t(ui.updateAllowInstall)}</p>
          <button type="button" onClick={() => void transfer.allowInstall()}>
            {t(ui.updateOpenSetting)}
          </button>
        </>
      )}
      {phase === 'installing' && <p>{t(ui.updateInstalling)}</p>}
      {phase === 'failed' && (
        <>
          <p>{t(ui.updateFailed)}</p>
          <button type="button" onClick={() => void transfer.download()}>
            {t(ui.retry)}
          </button>
          <DownloadLink url={release.downloadUrl} label={ui.updateDownloadInBrowser} />
        </>
      )}
    </div>
  )
}
