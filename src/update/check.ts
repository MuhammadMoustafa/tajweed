/**
 * The APK's update check: reads the newest GitHub release (src/update/releases.ts) and compares
 * it with the running version (src/update/version.ts). The startup check runs at most once a day
 * (at every start while an update waits) and stays silent on any failure; "Later" hides that one
 * version's banner. Only the APK calls
 * this (src/update/platform.ts): the PWA updates itself through its service worker.
 *
 * Pure apart from its injectable fetch, clock and storage, which tests replace, and the stored
 * release and dismissal, which every change announces to subscribeUpdate (useUpdatePrompt reads them).
 */
import { APK_ASSET_NAME, LATEST_RELEASE_API, releaseApkUrl, RELEASES_URL } from './releases'
import { isNewerVersion, parseVersion } from './version'

export interface Release {
  /** Without the tag's `v`, e.g. `0.3.0`. */
  version: string
  /** The `tajweed.apk` asset, or the release page when the asset is missing. */
  downloadUrl: string
  /** What the app may download and install itself; absent when GitHub gave no usable size or digest. */
  apk?: PublishedApk
}

/** The published APK's exact size in bytes and SHA-256 (64 lowercase hex digits). */
export interface PublishedApk {
  size: number
  sha256: string
}

export type CheckResult = { kind: 'up-to-date' } | { kind: 'available'; release: Release } | { kind: 'failed' }

/** The subset of Storage the check uses (localStorage in the app). */
export type UpdateStorage = Pick<Storage, 'getItem' | 'setItem'>

export interface CheckDeps {
  fetch?: typeof fetch
  /** Milliseconds since the epoch. */
  now?: () => number
  /** Undefined when storage is unavailable: then every startup may check. */
  storage?: UpdateStorage
}

const LAST_CHECK_KEY = 'tajweed.update.lastCheck'
const DISMISSED_KEY = 'tajweed.update.dismissed'
const RELEASE_KEY = 'tajweed.update.release'
/** A stored release is about 300 characters; a longer value is refused before it is parsed. */
const MAX_STORED_RELEASE = 4096
export const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000

/** localStorage, or undefined where touching it throws (private mode, blocked site data). */
export function browserStorage(): UpdateStorage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}

function read(storage: UpdateStorage | undefined, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null
  } catch {
    return null
  }
}

function write(storage: UpdateStorage | undefined, key: string, value: string) {
  try {
    storage?.setItem(key, value)
  } catch {
    // Storage full or blocked: the check just runs again next time.
  }
}

/** Only this repo's release pages and files: a false answer cannot offer another link. */
const releaseLink = (url: unknown): string | undefined =>
  typeof url === 'string' && url.startsWith(RELEASES_URL) ? url : undefined

/** An asset's size and digest, only when it is exactly this version's APK. */
function publishedApk(version: string, asset: Record<string, unknown> | undefined): PublishedApk | undefined {
  if (asset?.browser_download_url !== releaseApkUrl(version)) return undefined
  const { size, digest } = asset
  const sha256 = typeof digest === 'string' ? /^sha256:([0-9a-f]{64})$/.exec(digest)?.[1] : undefined
  if (!sha256 || typeof size !== 'number' || !Number.isSafeInteger(size) || size <= 0) return undefined
  return { size, sha256 }
}

/** The release in a `releases/latest` API response, or undefined when it has no usable version. */
export function releaseFromApi(json: unknown): Release | undefined {
  if (!json || typeof json !== 'object') return undefined
  const { tag_name: tag, html_url: page, assets } = json as {
    tag_name?: unknown
    html_url?: unknown
    assets?: unknown
  }
  if (typeof tag !== 'string' || !parseVersion(tag)) return undefined
  const asset = Array.isArray(assets)
    ? (assets as (Record<string, unknown> | undefined)[]).find((a) => a?.name === APK_ASSET_NAME)
    : undefined
  const downloadUrl = releaseLink(asset?.browser_download_url) ?? releaseLink(page)
  if (!downloadUrl) return undefined
  const version = tag.replace(/^v/, '')
  const apk = publishedApk(version, asset)
  return { version, downloadUrl, ...(apk && { apk }) }
}

/** Asks GitHub for the newest release and compares it with `current`; never throws. */
export async function checkForUpdate(current: string, deps: CheckDeps = {}): Promise<CheckResult> {
  const fetchFn = deps.fetch ?? globalThis.fetch
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { kind: 'failed' }
  try {
    const response = await fetchFn(LATEST_RELEASE_API, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
    })
    if (!response.ok) return { kind: 'failed' }
    const release = releaseFromApi(await response.json())
    if (!release) return { kind: 'failed' }
    const available = isNewerVersion(release.version, current)
    if (available) rememberRelease(release, deps.storage)
    else forgetRelease(deps.storage)
    // A waiting update does not start the day's rest: Android 11 restarts the app when installs are
    // allowed, and the next start must offer the update again.
    if (!available || isDismissed(release.version, deps.storage)) {
      write(deps.storage, LAST_CHECK_KEY, String((deps.now ?? Date.now)()))
    }
    return available ? { kind: 'available', release } : { kind: 'up-to-date' }
  } catch {
    return { kind: 'failed' }
  }
}

const updateListeners = new Set<() => void>()
const updateChanged = () => updateListeners.forEach((listen) => listen())

/** Tells the subscribed components (useUpdatePrompt) that the stored release or its dismissal changed. */
export function subscribeUpdate(listen: () => void): () => void {
  updateListeners.add(listen)
  return () => void updateListeners.delete(listen)
}

/**
 * Keeps the newest release a check found, kept even after "Later" so the header button can offer it
 * after a restart without another request. Stored in the API's own shape, so reading it back runs the
 * same checks as a fresh answer (releaseFromApi).
 */
export function rememberRelease(release: Release, storage: UpdateStorage | undefined) {
  const apk = release.apk
  write(
    storage,
    RELEASE_KEY,
    JSON.stringify({
      tag_name: `v${release.version}`,
      html_url: release.downloadUrl,
      assets: apk
        ? [
            {
              name: APK_ASSET_NAME,
              browser_download_url: releaseApkUrl(release.version),
              size: apk.size,
              digest: `sha256:${apk.sha256}`,
            },
          ]
        : [],
    }),
  )
  updateChanged()
}

/** Drops the stored release: the last check found nothing newer. */
export function forgetRelease(storage: UpdateStorage | undefined) {
  write(storage, RELEASE_KEY, '')
  updateChanged()
}

/** The stored release text (empty when none), for useSyncExternalStore; read only in the APK. */
export const storedReleaseText = (): string => read(browserStorage(), RELEASE_KEY) ?? ''

/**
 * The stored release, read back through releaseFromApi and kept only while newer than `current`.
 * Anything else (bad JSON, an unexpected link, a digest or size out of shape, an old version) is refused.
 */
export function releaseFromStored(text: string, current: string): Release | undefined {
  if (!text || text.length > MAX_STORED_RELEASE) return undefined
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return undefined
  }
  const release = releaseFromApi(json)
  return release && isNewerVersion(release.version, current) ? release : undefined
}

export const storedRelease = (current: string, storage: UpdateStorage | undefined) =>
  releaseFromStored(read(storage, RELEASE_KEY) ?? '', current)

/** True when no check in the last day ended with nothing to offer (or the clock went backwards). */
export function isCheckDue(now: number, storage: UpdateStorage | undefined): boolean {
  const last = Number(read(storage, LAST_CHECK_KEY))
  if (!Number.isFinite(last) || last <= 0) return true
  return now - last >= CHECK_INTERVAL_MS || now < last
}

/** "Later" on a version's banner: that version's banner stays hidden and the header button offers it. */
export function dismissVersion(version: string, storage: UpdateStorage | undefined) {
  write(storage, DISMISSED_KEY, version)
  updateChanged()
}

/** The banner comes back for the stored release (the header button asked for it). */
export function clearDismissal(storage: UpdateStorage | undefined) {
  write(storage, DISMISSED_KEY, '')
  updateChanged()
}

export const isDismissed = (version: string, storage: UpdateStorage | undefined) =>
  read(storage, DISMISSED_KEY) === version

/** The dismissed version's text (empty when none), for useSyncExternalStore; read only in the APK. */
export const storedDismissalText = (): string => read(browserStorage(), DISMISSED_KEY) ?? ''

/**
 * The startup check: at most once a day unless an update waits, silent on failure. The banner and the
 * header button read the stored release (useUpdatePrompt), so this resolves with nothing.
 */
export async function startupUpdateCheck(current: string, deps: CheckDeps = {}): Promise<void> {
  const now = (deps.now ?? Date.now)()
  if (!isCheckDue(now, deps.storage)) return
  await checkForUpdate(current, { ...deps, now: () => now })
}
