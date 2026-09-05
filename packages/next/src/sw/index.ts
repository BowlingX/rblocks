import type { PrecacheEntry } from 'serwist'

import { installEditorServiceWorker } from '@rblocks/core/pwa/sw'

import type { PathsInput } from '../paths.js'

import { resolvePaths } from '../paths.js'

export interface InstallServiceWorkerOptions {
  paths?: PathsInput
  precacheEntries?: (PrecacheEntry | string)[]
}

export function installServiceWorker({
  paths,
  precacheEntries,
}: InstallServiceWorkerOptions = {}) {
  return installEditorServiceWorker({
    editorPath: resolvePaths(paths).editor,
    staticAssetPattern: /^\/_next\/static\//u,
    precacheEntries,
  })
}
