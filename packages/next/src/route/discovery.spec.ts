import {
  NATIVE_APP_CLIENT_ID,
  NATIVE_APP_SCOPES,
} from '@rblocks/core/auth-actions'
import { CORE_VERSION } from '@rblocks/core/version'
import {
  discoveryDocumentSchema,
  PROTOCOL_VERSION,
} from '@rblocks/native-bridge/protocol'
import { NATIVE_BRIDGE_VERSION } from '@rblocks/native-bridge/version'
import { expect, it, vi } from 'vitest'

import { defineTestApp } from '../__fixtures__/app.js'
import { createRouteHandler } from './index.js'

vi.mock('next/cache', () => ({ revalidateTag: vi.fn() }))

const handlers = createRouteHandler(defineTestApp())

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

it('serves the discovery document through the well-known rewrite, cacheable for five minutes', async () => {
  const response = await discover()
  expect(response.status).toBe(200)
  expect(response.headers.get('content-type')).toBe('application/json')
  expect(response.headers.get('cache-control')).toBe('public, max-age=300')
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
      'richtext',
      'inspector',
      'presence',
      'camera',
      'navigation',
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

it('points the app at the public backend and the built-in native client', async () => {
  const document = await (await discover('/api/rblocks/discovery')).json()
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
    scopes: [...NATIVE_APP_SCOPES],
  })
})

it('answers only GET', async () => {
  const response = await discover('/.well-known/rblocks', 'POST')
  expect(response.status).toBe(405)
  expect(response.headers.get('allow')).toBe('GET')
})
