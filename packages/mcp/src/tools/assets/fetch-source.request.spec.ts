import { afterEach, expect, it, vi } from 'vitest'

import type { LocalResponse } from './__fixtures__/local-server.js'

import { localServer } from './__fixtures__/local-server.js'
import { fetchSource } from './fetch-source.js'

// The address guard blocks loopback, so the guarded lookup is dropped to reach a local server.
vi.mock('node:http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:http')>()
  return {
    ...actual,
    request: (url: URL, options: object, callback: () => void) =>
      actual.request(url, { ...options, lookup: undefined }, callback),
  }
})

const local = localServer('localhost')

afterEach(() => local.close())

it('identifies itself with a User-Agent', async () => {
  let userAgent: string | undefined
  const base = await local.listen((req) => {
    userAgent = req.headers['user-agent']
    return { headers: { 'content-type': 'image/png' }, body: 'x' }
  })
  await fetchSource(`${base}/a.png`, { maxBytes: 1000 })
  expect(userAgent).toMatch(/^rblocks-mcp\/\d/u)
})

it('points a refused fetch at the presigned mode', async () => {
  const base = await local.listen(() => ({ status: 403 }))
  await expect(
    fetchSource(`${base}/a.png`, { maxBytes: 1000 }),
  ).rejects.toThrow(/HTTP 403\. The host refused this server.*presigned mode/u)
})

it('keeps credentials and query tokens out of its messages', async () => {
  const base = await local.listen(() => ({ status: 404 }))
  const withSecrets = base.replace('://', '://user:secret@')
  const failure = fetchSource(`${withSecrets}/a.png?token=secret`, {
    maxBytes: 1000,
  })
  await expect(failure).rejects.toThrow(/\/a\.png answered with HTTP 404/u)
  await expect(failure).rejects.not.toThrow(/secret/u)
})

it('follows a redirect to the body it lands on', async () => {
  const base = await local.listen((req): LocalResponse =>
    req.url === '/moved.png'
      ? { status: 302, headers: { location: '/final.png' } }
      : { headers: { 'content-type': 'image/png' }, body: 'payload' },
  )
  const source = await fetchSource(`${base}/moved.png`, { maxBytes: 1000 })
  expect(source.bytes.toString()).toBe('payload')
  expect(source.filename).toBe('final.png')
})

it('names the file after the last path segment without an extension', async () => {
  const base = await local.listen(() => ({ body: 'payload' }))
  const source = await fetchSource(`${base}/photo-1570077188670?w=1600`, {
    maxBytes: 1000,
  })
  expect(source.filename).toBe('photo-1570077188670')
})

it('gives up once a redirect chain outruns the hop limit', async () => {
  let hops = 0
  const base = await local.listen(() => {
    hops += 1
    return { status: 302, headers: { location: `/hop-${hops}.png` } }
  })
  await expect(
    fetchSource(`${base}/a.png`, { maxBytes: 1000 }),
  ).rejects.toThrow(/redirected more than 3 times/u)
  expect(hops).toBe(4)
})

it('refuses a host this deployment does not allow', async () => {
  const base = await local.listen(() => ({ body: 'x' }))
  await expect(
    fetchSource(`${base}/a.png`, {
      maxBytes: 1000,
      allowedHosts: ['assets.example.com'],
    }),
  ).rejects.toThrow(/only fetches uploads from: assets\.example\.com/u)
})

it('fetches from a host on the allow list', async () => {
  const base = await local.listen(() => ({ body: 'ok' }))
  const source = await fetchSource(`${base}/a.png`, {
    maxBytes: 1000,
    allowedHosts: ['localhost'],
  })
  expect(source.bytes.toString()).toBe('ok')
})

it('gives up on a source that keeps the download open past the deadline', async () => {
  const base = await local.listen(() => ({
    headers: { 'content-type': 'image/png' },
    body: 'x',
    hold: true,
  }))
  await expect(
    fetchSource(`${base}/a.png`, { maxBytes: 1000, deadlineMs: 200 }),
  ).rejects.toThrow(/did not finish downloading/u)
})
