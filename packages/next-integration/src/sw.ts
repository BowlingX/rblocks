/// <reference lib="webworker" />
import type { PrecacheEntry, SerwistGlobalConfig } from 'serwist'

import { installEditorServiceWorker } from '@rblocks/core/pwa/sw'

import { EDITOR_PATH } from './lib/paths'

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined
  }
}

declare const self: WorkerGlobalScope

installEditorServiceWorker({
  editorPath: EDITOR_PATH,
  staticAssetPattern: /^\/_next\/static\//u,
  precacheEntries: self.__SW_MANIFEST,
})
