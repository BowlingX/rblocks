import { getPathMatch } from 'next/dist/shared/lib/router/utils/path-match.js'
import { existsSync } from 'node:fs'
import { afterEach, expect, test, vi } from 'vitest'

import { CACHE_LIFE } from '../cache-life.js'
import { hasCacheInternals } from '../cdn/next-internals.js'
import { createNextConfig } from './index.js'

vi.mock('../cdn/next-internals.js', () => ({
  hasCacheInternals: vi.fn(() => true),
}))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

async function rules(config: ReturnType<typeof createNextConfig>) {
  return {
    redirects: await config.redirects?.(),
    rewrites: await config.rewrites?.(),
  }
}

test('createNextConfig enables cache components, partial prefetching, the profiles and the well-known rewrites', async () => {
  const config = createNextConfig({ output: 'standalone' })
  expect(config.output).toBe('standalone')
  expect(config.cacheComponents).toBe(true)
  expect(config.partialPrefetching).toBe(true)
  expect(config.cacheLife).toEqual(CACHE_LIFE)
  expect(config.serverExternalPackages).toEqual(['ioredis', 'cloudflare'])
  const { redirects, rewrites } = await rules(config)
  expect(redirects).toBeUndefined()
  expect(rewrites).toEqual({
    beforeFiles: [
      {
        source: '/.well-known/oauth-protected-resource/:path*',
        destination: '/api/rblocks/oauth-protected-resource/:path*',
      },
      { source: '/.well-known/rblocks', destination: '/api/rblocks/discovery' },
    ],
    afterFiles: [],
    fallback: [],
  })
})

test('createNextConfig keeps the app rules and lets the app override profiles', async () => {
  const config = createNextConfig(
    {
      cacheLife: {
        'cms-absent': { revalidate: 10 },
        mine: { revalidate: 1 },
      },
      redirects: () =>
        Promise.resolve([
          { source: '/old', destination: '/new', permanent: false },
        ]),
      rewrites: () => Promise.resolve([{ source: '/a', destination: '/b' }]),
      serverExternalPackages: ['sharp'],
    },
    { paths: { api: '/api/cms' } },
  )
  expect(config.serverExternalPackages).toEqual([
    'sharp',
    'ioredis',
    'cloudflare',
  ])
  expect(config.cacheLife).toMatchObject({
    'cms-absent': { revalidate: 10 },
    'cms-degraded': { revalidate: 30 },
    mine: { revalidate: 1 },
  })
  const { redirects, rewrites } = await rules(config)
  expect(redirects?.map((rule) => rule.source)).toEqual(['/old'])
  expect(rewrites).toEqual({
    beforeFiles: [
      {
        source: '/.well-known/oauth-protected-resource/:path*',
        destination: '/api/cms/oauth-protected-resource/:path*',
      },
      { source: '/.well-known/rblocks', destination: '/api/cms/discovery' },
    ],
    afterFiles: [{ source: '/a', destination: '/b' }],
    fallback: [],
  })
})

test('createNextConfig lets the app turn partial prefetching off', () => {
  expect(
    createNextConfig({ partialPrefetching: false }).partialPrefetching,
  ).toBe(false)
})

test('createNextConfig hides the framework and sends security headers before the app headers', async () => {
  const config = createNextConfig(
    {
      headers: () =>
        Promise.resolve([
          { source: '/app', headers: [{ key: 'X-App', value: '1' }] },
        ]),
    },
    { paths: { pages: '/cms' } },
  )
  expect(config.poweredByHeader).toBe(false)
  expect(await config.headers?.()).toEqual([
    {
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      ],
    },
    {
      source: '/cms/editor/:path*',
      headers: [
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
      ],
    },
    {
      source: expect.stringContaining('%'),
      headers: [
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
      ],
    },
    { source: '/app', headers: [{ key: 'X-App', value: '1' }] },
  ])
})

test.each([
  ['/cms/%65ditor/page', true],
  ['/%63ms/editor', true],
  ['/cms/editor', false],
  ['/caf%C3%A9/a%20b', false],
])(
  'the escaped path %s is covered by the frame rule: %s',
  async (path, covered) => {
    const headers = await createNextConfig({}, { paths: { pages: '/cms' } })
      .headers!()
    const { source } = headers.find((rule) => rule.source.includes('%'))!
    expect(getPathMatch(source)(path) !== false).toBe(covered)
  },
)

test('createNextConfig lets the app send the framework header', () => {
  expect(createNextConfig({ poweredByHeader: true }).poweredByHeader).toBe(true)
})

test('createNextConfig prepends to grouped app rewrites', async () => {
  const config = createNextConfig({
    rewrites: () =>
      Promise.resolve({
        beforeFiles: [{ source: '/x', destination: '/y' }],
        afterFiles: [],
        fallback: [{ source: '/f', destination: '/g' }],
      }),
  })
  const { rewrites } = await rules(config)
  expect(rewrites).toMatchObject({
    beforeFiles: [
      { source: '/.well-known/oauth-protected-resource/:path*' },
      { source: '/.well-known/rblocks' },
      { source: '/x' },
    ],
    fallback: [{ source: '/f' }],
  })
})

test('createNextConfig sets the rblocks cache handler unless the app brings its own', () => {
  const handler = createNextConfig().cacheHandler
  expect(handler).toMatch(/\/cache\/handler\.[jt]s$/u)
  expect(existsSync(handler ?? '')).toBe(true)
  expect(createNextConfig({ cacheHandler: '/app/cache.js' }).cacheHandler).toBe(
    '/app/cache.js',
  )
})

test('createNextConfig leaves the cache handler out, with a warning, when Next.js moved its internals', () => {
  vi.mocked(hasCacheInternals).mockReturnValueOnce(false)
  const warn = vi.spyOn(console, 'warn').mockReturnValue()
  expect(createNextConfig().cacheHandler).toBeUndefined()
  expect(warn).toHaveBeenCalledOnce()
})

test('createNextConfig keeps the build quiet when the site lacks the optional Cloudflare SDK', () => {
  const ignore = { path: '**/legacy/**', title: 'Old' }
  const { turbopack } = createNextConfig({
    turbopack: { ignoreIssue: [ignore] },
  })
  const [own, sdk] = turbopack?.ignoreIssue ?? []
  expect(own).toBe(ignore)
  const { path, title } = sdk as { path: RegExp; title: RegExp }
  expect(path.test('../next/dist/cdn/cloudflare.js')).toBe(true)
  expect(title.test("Module not found: Can't resolve 'cloudflare'")).toBe(true)
  expect(title.test("Module not found: Can't resolve 'cloudflare-x'")).toBe(
    false,
  )
})
