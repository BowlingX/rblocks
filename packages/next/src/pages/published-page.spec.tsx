import { describe, expect, it, vi } from 'vitest'

import { defineTestApp } from '../__fixtures__/app.js'
import { cachedPageMeta } from './cached.js'
import {
  LayoutSymbol,
  PublishedPage,
  publishedPageMetadata,
} from './published-page.js'

vi.mock('./cached.js', () => ({
  CachedPageBody: () => null,
  CachedSymbol: () => null,
  cachedPageMeta: vi.fn((_appId: string, slug: string) =>
    Promise.resolve(
      slug === '/missing'
        ? null
        : {
            meta: { type: 'page', fields: { title: slug } },
            fallbackTitle: 'Doc',
          },
    ),
  ),
}))

const site = defineTestApp()

describe('published page entry points', () => {
  it('resolves the slug and maps the meta with the default mapper', async () => {
    expect(
      await publishedPageMetadata(site, Promise.resolve(['a', 'b'])),
    ).toEqual({ title: '/a/b' })
    expect(cachedPageMeta).toHaveBeenLastCalledWith('default', '/a/b')
    expect(await publishedPageMetadata(site)).toEqual({ title: '/index' })
    expect(await publishedPageMetadata(site, ['missing'])).toEqual({})
  })

  it('lets the page supply its own mapper', async () => {
    const metadata = await publishedPageMetadata(
      site,
      ['x'],
      (meta, context) => ({
        title: `${String(meta?.fields['title'])} by ${context.fallbackTitle}`,
      }),
    )
    expect(metadata).toEqual({ title: '/x by Doc' })
  })

  it('renders the cached body inside a suspense boundary', () => {
    const element = PublishedPage({ app: site, segments: ['x'] })
    expect(element.props.fallback).toBeNull()
    const symbol = LayoutSymbol({
      app: site,
      slug: '/layout/header',
      as: 'header',
    })
    expect(symbol.props).toEqual({
      appId: 'default',
      slug: '/layout/header',
      as: 'header',
    })
  })
})
