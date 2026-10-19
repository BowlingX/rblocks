import {
  defineCollection,
  defineLookup,
  defineLookupResolver,
  field,
} from '@rblocks/core/schema'
import { createMcpEndpoints } from '@rblocks/mcp'
import { exportJWK, generateKeyPair, type JWTPayload, SignJWT } from 'jose'
import { revalidateTag } from 'next/cache'
import { expect, it, onTestFinished, vi } from 'vitest'
import * as z from 'zod'

import { defineTestApp } from '../__fixtures__/app.js'
import { createRouteHandler } from './index.js'

vi.mock('next/cache', () => ({ revalidateTag: vi.fn() }))
vi.mock('@rblocks/mcp', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@rblocks/mcp')>()
  return { ...actual, createMcpEndpoints: vi.fn(actual.createMcpEndpoints) }
})

const site = defineTestApp()
const handlers = createRouteHandler(site)
const origin = 'http://localhost:3000'

function call(
  method: keyof typeof handlers,
  path: string,
  init: RequestInit = {},
  target = handlers,
) {
  const segments = path
    .replace(/^\/api\/rblocks\//u, '')
    .replace(/\?.*$/u, '')
    .split('/')
  return target[method](
    new Request(`${origin}${path}`, {
      method,
      headers: { host: 'localhost:3000' },
      ...init,
    }),
    { params: Promise.resolve({ rblocks: segments }) },
  )
}

function challengeScopes(header: string | null) {
  const match = /scope="([^"]*)"/u.exec(header ?? '')
  return (match?.[1] ?? '').split(' ').filter(Boolean)
}

it('challenges unauthenticated MCP requests with the metadata URL', async () => {
  const response = await call('POST', '/api/rblocks/mcp', {
    headers: { host: 'localhost:3000', 'content-type': 'application/json' },
    body: '{}',
  })
  expect(response.status).toBe(401)
  expect(response.headers.get('www-authenticate')).toContain(
    'resource_metadata="http://localhost:3000/.well-known/oauth-protected-resource/api/rblocks/mcp"',
  )
})

it('advertises the scopes the metadata document supports, including offline_access', async () => {
  const challenge = (
    await call('POST', '/api/rblocks/mcp', {
      headers: { host: 'localhost:3000', 'content-type': 'application/json' },
      body: '{}',
    })
  ).headers.get('www-authenticate')
  const metadata = (await (
    await call('GET', '/api/rblocks/oauth-protected-resource/api/rblocks/mcp')
  ).json()) as { resource: string; scopes_supported: string[] }
  expect(challengeScopes(challenge)).toEqual(metadata.scopes_supported)
  expect(challengeScopes(challenge)).toContain('offline_access')
  expect(metadata.resource).toBe('http://localhost:3000/api/rblocks/mcp')
})

it('asks for the scopes the app requires on top of the read pair', async () => {
  const scoped = createRouteHandler(
    defineTestApp({
      id: 'scoped',
      mcp: { requiredScopes: ['content:write'] },
    }),
  )
  const metadata = (await (
    await call(
      'GET',
      '/api/rblocks/oauth-protected-resource/api/rblocks/mcp',
      {},
      scoped,
    )
  ).json()) as { scopes_supported: string[] }
  expect(metadata.scopes_supported).toEqual([
    'content:read',
    'asset:read',
    'content:write',
    'offline_access',
  ])
})

it('answers browser preflight on the MCP endpoint', async () => {
  const response = await call('OPTIONS', '/api/rblocks/mcp')
  expect(response.status).toBe(204)
  expect(response.headers.get('access-control-allow-origin')).toBe('*')
})

it('serves the metadata document through the well-known rewrite', async () => {
  const response = await handlers.GET(
    new Request(
      `${origin}/.well-known/oauth-protected-resource/api/rblocks/mcp`,
    ),
    {
      params: Promise.resolve({
        rblocks: ['oauth-protected-resource', 'api', 'rblocks', 'mcp'],
      }),
    },
  )
  expect(response.status).toBe(200)
})

it('refuses forged preview nonces', async () => {
  const response = await call('GET', '/api/rblocks/mcp-app/verify?n=forged')
  expect(response.status).toBe(403)
})

it('guards and applies revalidation', async () => {
  expect((await call('POST', '/api/rblocks/revalidate')).status).toBe(401)
  const response = await call('POST', '/api/rblocks/revalidate', {
    headers: {
      host: 'localhost:3000',
      authorization: `Bearer ${site.env.BLOCKS_REVALIDATE_SECRET}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ tags: ['page:/index'] }),
  })
  expect(response.status).toBe(200)
  expect(revalidateTag).toHaveBeenCalledWith('page:/index', { expire: 0 })
})

it('answers 404 for unknown routes and 405 for wrong methods', async () => {
  expect((await call('GET', '/api/rblocks/nope')).status).toBe(404)
  const wrong = await call('GET', '/api/rblocks/revalidate')
  expect(wrong.status).toBe(405)
  expect(wrong.headers.get('allow')).toBe('POST')
})

it('explains a route file mounted under another prefix', async () => {
  await expect(
    handlers.GET(new Request(`${origin}/api/other/mcp`), {
      params: Promise.resolve({ rblocks: ['mcp'] }),
    }),
  ).rejects.toThrow('paths.api is /api/rblocks')
})

it('hands the app collections and their index spec to the MCP endpoints', () => {
  const posts = defineCollection({
    name: 'posts',
    titleField: 'title',
    fields: z.object({ title: field.string() }),
  })
  const app = defineTestApp({ id: 'collections', collections: { posts } })
  createRouteHandler(app)
  expect(createMcpEndpoints).toHaveBeenLastCalledWith(
    expect.objectContaining({
      collections: { posts },
      indexSpec: app.indexSpec,
    }),
  )
})

it('answers lookup requests that carry an editor session token', async () => {
  const hotels = defineLookup({ name: 'hotels', value: z.string() })
  const lookupSite = createRouteHandler(
    defineTestApp({
      id: 'lookups',
      lookups: [
        defineLookupResolver(hotels, {
          search: async (query) => [{ value: query, label: `Hotel ${query}` }],
          resolve: async () => [],
        }),
      ],
    }),
  )
  const keys = await generateKeyPair('EdDSA', { crv: 'Ed25519' })
  const jwk = { ...(await exportJWK(keys.publicKey)), alg: 'EdDSA', kid: 'k1' }
  const jwksFetch = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input) => {
      expect(String(input)).toBe('http://localhost:9005/api/auth/jwks')
      return Response.json({ keys: [jwk] })
    })
  onTestFinished(() => jwksFetch.mockRestore())
  const sign = (claims: JWTPayload) =>
    new SignJWT(claims)
      .setProtectedHeader({ alg: 'EdDSA', kid: 'k1' })
      .setIssuer('http://localhost:9005/api/auth')
      .setAudience('http://localhost:9005')
      .setSubject('user-1')
      .setExpirationTime('1m')
      .sign(keys.privateKey)
  const lookup = async (authorization: string) =>
    call(
      'POST',
      '/api/rblocks/lookup',
      {
        headers: {
          host: 'localhost:3000',
          'content-type': 'application/json',
          authorization,
        },
        body: JSON.stringify({ op: 'search', lookup: 'hotels', query: 'cal' }),
      },
      lookupSite,
    )

  const answered = await lookup(`Bearer ${await sign({})}`)
  expect(answered.status).toBe(200)
  await expect(answered.json()).resolves.toEqual({
    options: [{ value: 'cal', label: 'Hotel cal' }],
    complete: false,
  })
  expect((await lookup(`Bearer ${await sign({ azp: 'client' })}`)).status).toBe(
    401,
  )
  expect((await lookup('')).status).toBe(401)
  expect(
    (await call('GET', '/api/rblocks/lookup', {}, lookupSite)).status,
  ).toBe(405)
})
