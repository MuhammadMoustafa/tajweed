import { describe, expect, it, vi } from 'vitest'
import {
  CHECK_INTERVAL_MS,
  checkForUpdate,
  clearDismissal,
  dismissVersion,
  forgetRelease,
  isCheckDue,
  rememberRelease,
  releaseFromApi,
  releaseFromStored,
  startupUpdateCheck,
  storedRelease,
  type UpdateStorage,
} from './check'
import { LATEST_RELEASE_API } from './releases'

const APK_URL = 'https://github.com/MuhammadMoustafa/tajweed/releases/download/v0.3.0/tajweed.apk'
const PAGE_URL = 'https://github.com/MuhammadMoustafa/tajweed/releases/tag/v0.3.0'
const latest = (tag = 'v0.3.0') => ({
  tag_name: tag,
  html_url: PAGE_URL,
  assets: [
    { name: 'notes.txt', browser_download_url: 'https://example.invalid/notes.txt' },
    { name: 'tajweed.apk', browser_download_url: APK_URL },
  ],
})

function memoryStorage(): UpdateStorage & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) }
}

const answering = (body: unknown, ok = true) =>
  vi.fn(async () => ({ ok, json: async () => body }) as Response) as unknown as typeof fetch & ReturnType<typeof vi.fn>

const DAY = CHECK_INTERVAL_MS
const T0 = Date.UTC(2026, 9, 1, 8)

describe('releaseFromApi', () => {
  it('takes the version without its v and the tajweed.apk asset', () => {
    expect(releaseFromApi(latest())).toEqual({ version: '0.3.0', downloadUrl: APK_URL })
  })

  it('falls back to the release page when the APK asset is missing', () => {
    expect(releaseFromApi({ ...latest(), assets: [] })).toEqual({ version: '0.3.0', downloadUrl: PAGE_URL })
  })

  it('gives the size and digest of exactly this version\'s APK, for the app to install itself', () => {
    const sha256 = '0123456789abcdef'.repeat(4)
    const good = { name: 'tajweed.apk', browser_download_url: APK_URL, size: 3882450, digest: `sha256:${sha256}` }
    const apkOf = (asset: unknown) => releaseFromApi({ ...latest(), assets: [asset] })?.apk
    expect(apkOf(good)).toEqual({ size: 3882450, sha256 })
    for (const digest of [undefined, null, sha256, `sha512:${sha256}`, `sha256:${sha256}0`, `sha256:${sha256.toUpperCase()}`]) {
      expect(apkOf({ ...good, digest })).toBeUndefined()
    }
    for (const size of [undefined, '3882450', 0, -1, 1.5, 2 ** 60]) expect(apkOf({ ...good, size })).toBeUndefined()
    expect(apkOf({ ...good, browser_download_url: APK_URL.replace('v0.3.0', 'v0.2.0') })).toBeUndefined()
  })

  it('never links outside this repo\'s releases', () => {
    const evil = 'https://github.com.evil.example/MuhammadMoustafa/tajweed/releases/x'
    const asset = { name: 'tajweed.apk', browser_download_url: 'javascript:alert(1)' }
    expect(releaseFromApi({ ...latest(), assets: [null, asset] })?.downloadUrl).toBe(PAGE_URL)
    expect(releaseFromApi({ ...latest(), html_url: evil, assets: [asset] })).toBeUndefined()
  })

  it('rejects a response without a version tag or any link', () => {
    expect(releaseFromApi({ ...latest(), tag_name: 'nightly' })).toBeUndefined()
    expect(releaseFromApi({ tag_name: 'v0.3.0' })).toBeUndefined()
    expect(releaseFromApi(null)).toBeUndefined()
    expect(releaseFromApi('v0.3.0')).toBeUndefined()
  })
})

describe('checkForUpdate', () => {
  it('asks the latest-release API and reports a newer version', async () => {
    const fetch = answering(latest())
    expect(await checkForUpdate('0.2.0', { fetch })).toEqual({
      kind: 'available',
      release: { version: '0.3.0', downloadUrl: APK_URL },
    })
    expect(fetch).toHaveBeenCalledWith(LATEST_RELEASE_API, expect.objectContaining({ cache: 'no-store' }))
  })

  it('is up to date on the same or an older release', async () => {
    expect(await checkForUpdate('0.3.0', { fetch: answering(latest()) })).toEqual({ kind: 'up-to-date' })
    expect(await checkForUpdate('0.4.0', { fetch: answering(latest()) })).toEqual({ kind: 'up-to-date' })
  })

  it('fails, never throws, when offline, on an HTTP error or on a bad body', async () => {
    const offline = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    }) as unknown as typeof fetch
    expect(await checkForUpdate('0.2.0', { fetch: offline })).toEqual({ kind: 'failed' })
    expect(await checkForUpdate('0.2.0', { fetch: answering({ message: 'rate limited' }, false) })).toEqual({ kind: 'failed' })
    expect(await checkForUpdate('0.2.0', { fetch: answering({ message: 'Not Found' }) })).toEqual({ kind: 'failed' })
  })
})

describe('isCheckDue', () => {
  it('is due with no record, a day after the last check, or when the clock went back', () => {
    const storage = memoryStorage()
    expect(isCheckDue(T0, storage)).toBe(true)
    storage.setItem('tajweed.update.lastCheck', String(T0))
    expect(isCheckDue(T0 + DAY - 1, storage)).toBe(false)
    expect(isCheckDue(T0 + DAY, storage)).toBe(true)
    expect(isCheckDue(T0 - 1, storage)).toBe(true)
  })

  it('is due when storage is missing or throws', () => {
    const throwing: UpdateStorage = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }
    expect(isCheckDue(T0, undefined)).toBe(true)
    expect(isCheckDue(T0, throwing)).toBe(true)
    expect(() => dismissVersion('0.3.0', throwing)).not.toThrow()
  })
})

describe('startupUpdateCheck', () => {
  it.each([
    ['up to date', '0.3.0'],
    ['the update was put off with Later', '0.2.0'],
  ])('checks at most once a day when %s', async (_, current) => {
    const storage = memoryStorage()
    dismissVersion('0.3.0', storage)
    const fetch = answering(latest())
    await startupUpdateCheck(current, { fetch, storage, now: () => T0 })
    await startupUpdateCheck(current, { fetch, storage, now: () => T0 + DAY / 2 })
    expect(fetch).toHaveBeenCalledTimes(1)
    await startupUpdateCheck(current, { fetch, storage, now: () => T0 + DAY })
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('keeps a waiting update, so it is offered again at the next start', async () => {
    const storage = memoryStorage()
    const fetch = answering(latest())
    const waiting = { version: '0.3.0', downloadUrl: APK_URL }
    await startupUpdateCheck('0.2.0', { fetch, storage, now: () => T0 })
    expect(storedRelease('0.2.0', storage)).toEqual(waiting)
    await startupUpdateCheck('0.2.0', { fetch, storage, now: () => T0 + 1000 })
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(storedRelease('0.2.0', storage)).toEqual(waiting)
  })

  it('tries again at the next startup after a failed check, and keeps what was stored', async () => {
    const storage = memoryStorage()
    await startupUpdateCheck('0.2.0', { fetch: answering(latest()), storage, now: () => T0 })
    await startupUpdateCheck('0.2.0', { fetch: answering({}, false), storage, now: () => T0 + DAY })
    expect(storedRelease('0.2.0', storage)).toEqual({ version: '0.3.0', downloadUrl: APK_URL })
    const fetch = answering(latest())
    await startupUpdateCheck('0.2.0', { fetch, storage, now: () => T0 + DAY + 1000 })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('a put-off version still counts as the day check: no request until a day has passed', async () => {
    const storage = memoryStorage()
    dismissVersion('0.3.0', storage)
    const fetch = answering(latest())
    await startupUpdateCheck('0.2.0', { fetch, storage, now: () => T0 })
    await startupUpdateCheck('0.2.0', { fetch, storage, now: () => T0 + DAY / 2 })
    expect(fetch).toHaveBeenCalledTimes(1)
    await startupUpdateCheck('0.2.0', { fetch, storage, now: () => T0 + DAY })
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(storedRelease('0.2.0', storage)).toEqual({ version: '0.3.0', downloadUrl: APK_URL })
  })

  it('forgets the stored release when the latest version is the running one', async () => {
    const storage = memoryStorage()
    rememberRelease({ version: '0.3.0', downloadUrl: APK_URL }, storage)
    await startupUpdateCheck('0.3.0', { fetch: answering(latest()), storage, now: () => T0 })
    expect(storedRelease('0.2.0', storage)).toBeUndefined()
  })
})

describe('the stored release', () => {
  const apk = { size: 4000, sha256: 'c'.repeat(64) }
  const withApk = { version: '0.3.0', downloadUrl: APK_URL, apk }

  it('reads back exactly what was stored, through the same checks as a fresh answer', () => {
    const storage = memoryStorage()
    rememberRelease(withApk, storage)
    expect(storedRelease('0.2.0', storage)).toEqual(withApk)
    expect(storedRelease('0.3.0', storage)).toBeUndefined() // not newer than the running version
  })

  it('is cleared by forgetRelease and by an empty value', () => {
    const storage = memoryStorage()
    rememberRelease(withApk, storage)
    forgetRelease(storage)
    expect(storedRelease('0.2.0', storage)).toBeUndefined()
  })

  it.each([
    ['not JSON', 'tajweed'],
    ['another host', JSON.stringify({ tag_name: 'v0.3.0', html_url: 'https://example.invalid/tajweed.apk', assets: [] })],
    ['a tag that is not a version', JSON.stringify({ tag_name: 'latest', html_url: APK_URL, assets: [] })],
    ['a value too long to be a release', 'x'.repeat(5000)],
  ])('refuses %s', (_, text) => {
    expect(releaseFromStored(text, '0.2.0')).toBeUndefined()
  })

  // A bad asset never widens what the banner may install: the release keeps only the repo's page
  // link, with no size or digest, so the app offers the browser link alone.
  it.each([
    [
      'an APK URL outside the release',
      { browser_download_url: 'https://example.invalid/x.apk', size: 4000, digest: `sha256:${'c'.repeat(64)}` },
    ],
    ['a digest that is not SHA-256', { browser_download_url: APK_URL, size: 4000, digest: 'md5:abc' }],
    ['a size that is not a positive whole number', { browser_download_url: APK_URL, size: -1, digest: `sha256:${'c'.repeat(64)}` }],
  ])('keeps only the browser link for %s', (_, asset) => {
    const text = JSON.stringify({ tag_name: 'v0.3.0', html_url: APK_URL, assets: [{ name: 'tajweed.apk', ...asset }] })
    expect(releaseFromStored(text, '0.2.0')).toEqual({ version: '0.3.0', downloadUrl: APK_URL })
  })

  it('a dismissal is cleared by clearDismissal, so the banner comes back', () => {
    const storage = memoryStorage()
    dismissVersion('0.3.0', storage)
    clearDismissal(storage)
    expect(storage.data.get('tajweed.update.dismissed')).toBe('')
  })
})
