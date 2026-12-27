import { useSyncExternalStore } from 'react'
import { APP_VERSION } from './appVersion'
import { browserStorage, knownNewerVersion, subscribeKnownVersion } from './check'
import { isAndroidApp } from './platform'

/**
 * True in the Android APK when a check has found a version newer than the running one, whether or
 * not its banner was put off with Later. Always false in a browser, the PWA and the iOS app, which
 * never check GitHub (the About tab's dot, src/components/SiteHeader.tsx).
 */
export function useNewerVersionKnown(): boolean {
  return useSyncExternalStore(subscribeKnownVersion, () =>
    isAndroidApp() && knownNewerVersion(APP_VERSION, browserStorage()) !== undefined,
  )
}
