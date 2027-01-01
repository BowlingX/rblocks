import {
  NATIVE_APP_CLIENT_ID,
  NATIVE_APP_REDIRECT_URI,
  NATIVE_APP_SCOPES,
} from '@rblocks/core/auth-actions'
import { logger } from '@rblocks/core/logger'
import { CORE_VERSION } from '@rblocks/core/version'
import {
  discoveryDocumentSchema,
  PROTOCOL_VERSION,
} from '@rblocks/native-bridge/protocol'
import { NATIVE_BRIDGE_VERSION } from '@rblocks/native-bridge/version'
import { cacheLife } from 'next/cache'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { defineTestApp } from '../__fixtures__/app.js'
import { createRouteHandler } from './index.js'

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), revalidateTag: vi.fn() }))

const NATIVE_CLIENT = {
  redirectUri: NATIVE_APP_REDIRECT_URI,
  scopes: [...NATIVE_APP_SCOPES],
}

const backend = vi.fn<typeof fetch>()
let handlers: ReturnType<typeof createRouteHandler>

beforeEach(() => {
  vi.mocked(cacheLife).mockClear()
  backend.mockImplementation(async () => Response.json(NATIVE_CLIENT))
  vi.spyOn(globalThis, 'fetch').mockImplementation(backend)
  handlers = createRouteHandler(defineTestApp())
})

afterEach(() => {
  vi.restoreAllMocks()
})

function discover(
  path = '/.well-known/rblocks',
  method: 'GET' | 'POST' = 'GET',
) {
  return handlers[method](
    new Request(`http://localhost:3000${path}`, { method }),
    {
      params: Promise.resolve({ rblocks: ['discovery'] }),
    },
  )
}

it('serves the discovery document through the well-known rewrite, revalidated by caches on every read', async () => {
  const response = await discover()
  expect(response.status).toBe(200)
  expect(response.headers.get('content-type')).toBe('application/json')
  expect(response.headers.get('cache-control')).toBe('no-cache')
  expect(discoveryDocumentSchema.parse(await response.json())).toBeTruthy()
})

it('names the versions, the protocol range, the page, its presets and locales', async () => {
  const document = await (await discover()).json()
  expect(document).toMatchObject({
    versions: { core: CORE_VERSION, nativeBridge: NATIVE_BRIDGE_VERSION },
    protocol: {
      min: { major: PROTOCOL_VERSION.major, minor: 0 },
      max: PROTOCOL_VERSION,
    },
    capabilities: [
      'canvas',
      'outline',
      'inspector',
      'richtext',
      'presence',
      'pointers',
      'navigation',
      'camera',
      'pageScroll',
      'backdropFilters',
    ],
    native: {
      url: 'http://localhost:3000/rblocks/native',
      locales: ['en', 'de'],
    },
  })
  expect(
    document.native.presets.map(
      ({ viewport }: { viewport: string }) => viewport,
    ),
  ).toEqual(['desktop', 'tablet', 'mobile'])
})

it('points the app at the public backend and the native client the backend registered', async () => {
  const document = await (await discover('/api/rblocks/discovery')).json()
  expect(String(backend.mock.calls[0]?.[0])).toBe(
    `http://localhost:9005/api/auth/native-app/client?client_id=${NATIVE_APP_CLIENT_ID}`,
  )
  expect(document.backend).toEqual({
    graphqlUrl: 'http://localhost:9005/api/graphql',
    collaborationUrl: 'ws://localhost:9005/api/collaboration',
    assetProxyBase: 'http://localhost:9005/api/assets',
    avatarBase: 'http://localhost:9005/api/avatars/',
  })
  expect(document.auth).toEqual({
    issuer: 'http://localhost:9005/api/auth',
    resource: 'http://localhost:9005',
    clientId: NATIVE_APP_CLIENT_ID,
    redirectUri: NATIVE_APP_REDIRECT_URI,
    scopes: [...NATIVE_APP_SCOPES],
  })
})

it("names the site's revision, outside the cached document", async () => {
  const document = await (await discover()).json()
  expect(document.schemaRevision).toMatch(/^v1:[0-9a-f]{64}$/u)
})

it('caches the native client for five minutes', async () => {
  await discover()
  expect(cacheLife).toHaveBeenCalledExactlyOnceWith('native-client')
})

it('answers 503 while the backend names no native app client, and asks again after a minute', async () => {
  const warned = vi.spyOn(logger, 'warn').mockImplementation(() => {})
  backend.mockResolvedValueOnce(new Response(null, { status: 404 }))
  const response = await discover()
  expect(response.status).toBe(503)
  expect(response.headers.get('cache-control')).toBe('no-store')
  expect(cacheLife).toHaveBeenCalledExactlyOnceWith('cms-absent')
  expect(warned).toHaveBeenCalledOnce()
})

it('answers 503 without caching while the backend is unreachable, so a cached document stays in use', async () => {
  const logged = vi.spyOn(logger, 'error').mockImplementation(() => {})
  backend.mockRejectedValueOnce(new TypeError('fetch failed'))
  expect((await discover()).status).toBe(503)
  expect(cacheLife).not.toHaveBeenCalled()
  expect(logged).toHaveBeenCalledOnce()
})

it('answers only GET', async () => {
  const response = await discover('/.well-known/rblocks', 'POST')
  expect(response.status).toBe(405)
  expect(response.headers.get('allow')).toBe('GET')
})
