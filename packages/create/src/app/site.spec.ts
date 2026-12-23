import { expect, test } from 'vitest'

import { scaffoldSite } from '../site-fixture.ts'
import { DEFAULT_PORTS } from '../stack.ts'
import { localSite, siteIsReady } from './site.ts'

test('localSite reads the address and the dev command from the project', () => {
  const dir = scaffoldSite({
    ports: { ...DEFAULT_PORTS, app: 3002 },
    packageManagerVersion: '11.6.0',
  })
  expect(localSite(dir)).toEqual({
    url: 'http://localhost:3002',
    command: 'npm',
    args: ['run', 'dev'],
  })
})

test('siteIsReady waits for the document the native app connects with', async () => {
  const asked: unknown[] = []
  const statuses = [503, 200]
  const fetchFn = ((url: unknown) => {
    asked.push(url)
    return Promise.resolve(new Response(null, { status: statuses.shift()! }))
  }) as typeof fetch
  expect(await siteIsReady('http://localhost:3000', () => false, fetchFn)).toBe(
    true,
  )
  expect(asked).toEqual(
    Array.from(
      { length: 2 },
      () => 'http://localhost:3000/.well-known/rblocks',
    ),
  )
})

test('siteIsReady ends with the site or the deadline', async () => {
  const refused = (() => Promise.reject(new Error('refused'))) as typeof fetch
  expect(await siteIsReady('http://x', () => true, refused)).toBe(false)
  expect(await siteIsReady('http://x', () => false, refused, 0)).toBe(false)
})
