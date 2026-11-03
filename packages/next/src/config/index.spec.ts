import { expect, test } from 'vitest'

import { CACHE_LIFE } from '../cache-life.js'
import { createNextConfig } from './index.js'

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
  expect(config.serverExternalPackages).toEqual(['ioredis'])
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
  expect(config.serverExternalPackages).toEqual(['sharp', 'ioredis'])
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
