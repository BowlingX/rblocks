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
      slug === '/missing' ? null : { meta: { fields: { title: slug } } },
    ),
  ),
}))

const site = defineTestApp()
const titleOnly = (meta: { fields: Record<string, unknown> } | undefined) => ({
  title: String(meta?.fields['title']),
})

describe('published page entry points', () => {
  it('resolves the slug and hands the meta to the mapper', async () => {
    expect(
      await publishedPageMetadata(site, titleOnly, Promise.resolve(['a', 'b'])),
    ).toEqual({ title: '/a/b' })
    expect(cachedPageMeta).toHaveBeenLastCalledWith('default', '/a/b')
    expect(await publishedPageMetadata(site, titleOnly)).toEqual({
      title: '/index',
    })
    expect(await publishedPageMetadata(site, titleOnly, ['missing'])).toEqual(
      {},
    )
  })

  it('passes the slug to the mapper', async () => {
    const metadata = await publishedPageMetadata(
      site,
      (meta, slug) => ({
        title: `${String(meta?.fields['title'])} at ${slug}`,
      }),
      ['x'],
    )
    expect(metadata).toEqual({ title: '/x at /x' })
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
