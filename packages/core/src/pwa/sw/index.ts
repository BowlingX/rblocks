import {
  CacheFirst,
  ExpirationPlugin,
  NetworkFirst,
  type PrecacheEntry,
  Serwist,
} from 'serwist'

import { REAUTH_CALLBACK_SEGMENT } from '#auth-actions'

export const EDITOR_SHELL_CACHE = 'rblocks-editor-shell'
export const EDITOR_STATIC_CACHE = 'rblocks-editor-static'

export interface EditorServiceWorkerConfig {
  /** Pathname the host serves the editor shell page from, e.g. `/editor`. */
  editorPath: string
  /**
   * Same-origin pathname pattern of the host's immutable, content-hashed
   * build assets, e.g. `/^\/_next\/static\//u` for Next.js.
   */
  staticAssetPattern: RegExp
  /** Precache manifest injected by the host build (`self.__SW_MANIFEST`). */
  precacheEntries?: (PrecacheEntry | string)[]
}

/**
 * The shell answers every editor route, apart from the re-authentication
 * popup: that one is its own page, and caching it under the shell key would
 * hand the editor a window that closes itself.
 */
export function isEditorShellPath(editorPath: string, pathname: string) {
  if (pathname === `${editorPath}/${REAUTH_CALLBACK_SEGMENT}`) return false
  return pathname === editorPath || pathname.startsWith(`${editorPath}/`)
}

export function installEditorServiceWorker({
  editorPath,
  staticAssetPattern,
  precacheEntries,
}: EditorServiceWorkerConfig) {
  const serwist = new Serwist({
    precacheEntries,
    skipWaiting: false,
    clientsClaim: true,
    navigationPreload: true,
    runtimeCaching: [
      {
        matcher: ({ request, url, sameOrigin }) =>
          sameOrigin &&
          request.mode === 'navigate' &&
          isEditorShellPath(editorPath, url.pathname),
        handler: new NetworkFirst({
          cacheName: EDITOR_SHELL_CACHE,
          networkTimeoutSeconds: 4,
          plugins: [
            {
              cacheKeyWillBeUsed: () => Promise.resolve(editorPath),
            },
          ],
        }),
      },
      {
        matcher: ({ url, sameOrigin }) =>
          sameOrigin && staticAssetPattern.test(url.pathname),
        handler: new CacheFirst({
          cacheName: EDITOR_STATIC_CACHE,
          plugins: [
            new ExpirationPlugin({
              maxEntries: 300,
              maxAgeSeconds: 30 * 24 * 60 * 60,
            }),
          ],
        }),
      },
    ],
  })
  serwist.addEventListeners()
  return serwist
}
