import { describe, expect, test } from 'vitest'

import { CACHE_LIFE, createNextConfig } from './index.js'

async function rules(config: ReturnType<typeof createNextConfig>) {
  return {
    redirects: await config.redirects?.(),
    rewrites: await config.rewrites?.(),
  }
}

describe('createNextConfig', () => {
  test('enables cache components, the profiles, the home redirect and the well-known rewrite', async () => {
    const config = createNextConfig({ output: 'standalone' })
    expect(config.output).toBe('standalone')
    expect(config.cacheComponents).toBe(true)
    expect(config.cacheLife).toEqual(CACHE_LIFE)
    const { redirects, rewrites } = await rules(config)
    expect(redirects).toEqual([
      { source: '/index', destination: '/', permanent: true },
    ])
    expect(rewrites).toEqual({
      beforeFiles: [
        {
          source: '/.well-known/oauth-protected-resource/:path*',
          destination: '/api/rblocks/oauth-protected-resource/:path*',
        },
      ],
      afterFiles: [],
      fallback: [],
    })
  })

  test('keeps the app rules and lets the app override profiles', async () => {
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
      },
      { paths: { api: '/api/cms' }, homeSlug: 'home' },
    )
    expect(config.cacheLife).toMatchObject({
      'cms-absent': { revalidate: 10 },
      'cms-degraded': { revalidate: 30 },
      mine: { revalidate: 1 },
    })
    const { redirects, rewrites } = await rules(config)
    expect(redirects?.map((rule) => rule.source)).toEqual(['/home', '/old'])
    expect(rewrites).toEqual({
      beforeFiles: [
        {
          source: '/.well-known/oauth-protected-resource/:path*',
          destination: '/api/cms/oauth-protected-resource/:path*',
        },
      ],
      afterFiles: [{ source: '/a', destination: '/b' }],
      fallback: [],
    })
  })

  test('prepends to grouped app rewrites', async () => {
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
        { source: '/x' },
      ],
      fallback: [{ source: '/f' }],
    })
  })
})
