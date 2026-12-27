import { vi } from 'vitest'
import { releaseApkUrl } from '../update/releases'
import type { Installable, UpdateBridge } from '../update/transfer'

/** Test only: a release with a size and digest. */
export const installable = (version: string): Installable => ({
  version,
  downloadUrl: releaseApkUrl(version),
  apk: { size: 4000, sha256: 'a'.repeat(64) },
})

/** Test only: the native plugin where everything succeeds, except what `overrides` changes. */
export function fakeBridge(overrides: Partial<UpdateBridge> = {}) {
  let listener: (progress: { bytes: number }) => void = () => {}
  const calls: UpdateBridge = {
    status: async () => ({ metered: false, canInstall: true }),
    download: async () => {},
    cancel: async () => {},
    openInstallSettings: async () => ({ canInstall: true }),
    install: async () => ({ installed: true }),
    addListener: async (_event, added) => {
      listener = added
    },
    ...overrides,
  }
  return {
    status: vi.fn(calls.status),
    download: vi.fn(calls.download),
    cancel: vi.fn(calls.cancel),
    openInstallSettings: vi.fn(calls.openInstallSettings),
    install: vi.fn(calls.install),
    addListener: vi.fn(calls.addListener),
    /** The plugin reporting bytes received. */
    progress: (bytes: number) => listener({ bytes }),
  }
}
