import { type ReactNode, isValidElement } from 'react'

import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { AssetDeliveryRaw, AssetFieldValue } from '#fields/asset/types.js'

import { field } from '#schema'

import type { CachedResolve } from './resolve-external-fields.js'

import { createStaticRichTextRender } from './static-richtext.js'

const IMG_ID = 'a1b2c3d4-1234-4abc-8def-1234567890ab'
const VID_ID = 'b1b2c3d4-1234-4abc-8def-1234567890ab'
const FILE_ID = 'c1b2c3d4-1234-4abc-8def-1234567890ab'
const THUMBHASH = '1QcSHQRnh493V4dIh4eXh1h4kJUI'

const assetsSchema = field.richtext({
  assets: {
    accept: ['image', 'video', 'other'],
    image: { widths: [400, 800] },
  },
})

const richDoc = {
  type: 'doc',
  content: [
    { type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] },
    {
      type: 'asset',
      attrs: {
        id: IMG_ID,
        kind: 'image',
        width: 800,
        height: 500,
        thumbhash: THUMBHASH,
      },
    },
    { type: 'asset', attrs: { id: VID_ID, kind: 'video' } },
    { type: 'asset', attrs: { id: FILE_ID, kind: 'other' } },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Get the ' },
        {
          type: 'text',
          text: 'brochure',
          marks: [{ type: 'assetLink', attrs: { id: FILE_ID, kind: 'other' } }],
        },
      ],
    },
  ],
}

const ROWS: Record<string, AssetDeliveryRaw> = {
  [IMG_ID]: {
    id: IMG_ID,
    kind: 'image',
    mimeType: 'image/png',
    width: 800,
    height: 500,
    thumbhash: THUMBHASH,
    src: `signed/${IMG_ID}/800`,
    sources: [
      { width: 400, url: `signed/${IMG_ID}/400` },
      { width: 800, url: `signed/${IMG_ID}/800` },
    ],
    downloadUrl: `dl/${IMG_ID}`,
    altText: 'A photo',
    customMetadata: null,
  },
  [VID_ID]: {
    id: VID_ID,
    kind: 'video',
    mimeType: 'video/mp4',
    width: null,
    height: null,
    thumbhash: null,
    src: null,
    sources: [],
    downloadUrl: `dl/${VID_ID}`,
    altText: 'A clip',
    customMetadata: null,
  },
  [FILE_ID]: {
    id: FILE_ID,
    kind: 'other',
    mimeType: 'application/pdf',
    width: null,
    height: null,
    thumbhash: null,
    src: null,
    sources: [],
    downloadUrl: `dl/${FILE_ID}`,
    altText: null,
    customMetadata: null,
  },
}

async function resolveAsyncTree(node: ReactNode): Promise<ReactNode> {
  if (!isValidElement(node)) return node
  if (typeof node.type !== 'function') return node
  const result = (node.type as (p: unknown) => unknown)(node.props)
  return resolveAsyncTree(
    (result instanceof Promise ? await result : result) as ReactNode,
  )
}

async function renderStatic(node: ReactNode) {
  return render(<>{await resolveAsyncTree(node)}</>)
}

afterEach(cleanup)

describe('createStaticRichTextRender', () => {
  it('resolves all markers of a field in one call and renders per kind', async () => {
    const cachedResolve = vi.fn<CachedResolve>(async (_name, input) => {
      const { value } = input as { value: AssetFieldValue[] }
      return value.map((m) => ROWS[m.id])
    })

    const renderFn = createStaticRichTextRender(cachedResolve)
    const { container } = await renderStatic(
      renderFn(richDoc, 'body', assetsSchema),
    )

    expect(cachedResolve).toHaveBeenCalledTimes(1)
    expect(cachedResolve).toHaveBeenCalledWith('blocks:asset', {
      value: [
        expect.objectContaining({ id: IMG_ID, kind: 'image' }),
        expect.objectContaining({ id: VID_ID, kind: 'video' }),
        expect.objectContaining({ id: FILE_ID, kind: 'other' }),
      ],
      config: { image: { widths: [400, 800] } },
    })

    const img = container.querySelector('img')
    expect(img?.getAttribute('src')).toBe(`signed/${IMG_ID}/800`)
    expect(img?.getAttribute('srcset')).toContain(`signed/${IMG_ID}/400 400w`)
    expect(img?.getAttribute('alt')).toBe('A photo')

    expect(container.querySelector('video')?.getAttribute('src')).toBe(
      `dl/${VID_ID}`,
    )
    const link = container.querySelector('a[download]')
    expect(link?.getAttribute('href')).toBe(`dl/${FILE_ID}`)
    expect(link?.textContent).toBe('brochure')
    expect(container.textContent).not.toContain('Download')
    expect(container.textContent).toContain('Hello')
  })

  it('renders synchronously without any resolver call for asset-free content', async () => {
    const cachedResolve = vi.fn<CachedResolve>(async () => [])
    const renderFn = createStaticRichTextRender(cachedResolve)

    const { container } = await renderStatic(
      renderFn(
        {
          type: 'doc',
          content: [
            { type: 'paragraph', content: [{ type: 'text', text: 'Plain' }] },
          ],
        },
        'body',
        assetsSchema,
      ),
    )

    expect(cachedResolve).not.toHaveBeenCalled()
    expect(container.textContent).toContain('Plain')
  })

  it('falls back to thumbhash placeholders without a resolver', async () => {
    const renderFn = createStaticRichTextRender(null)
    const { container } = await renderStatic(
      renderFn(richDoc, 'body', assetsSchema),
    )

    const img = container.querySelector('img')
    expect(img?.getAttribute('src')).toMatch(/^data:image\/png/u)
    expect(container.querySelector('video')).toBeNull()

    expect(container.querySelector('a')).toBeNull()
    expect(container.textContent).toContain('brochure')
  })

  it('degrades to placeholders when the resolver throws', async () => {
    const cachedResolve = vi.fn<CachedResolve>(() =>
      Promise.reject(new Error('offline')),
    )
    const renderFn = createStaticRichTextRender(cachedResolve)

    const { container } = await renderStatic(
      renderFn(richDoc, 'body', assetsSchema),
    )

    expect(container.querySelector('img')?.getAttribute('src')).toMatch(
      /^data:image\/png/u,
    )
    expect(container.querySelector('a')).toBeNull()
    expect(container.textContent).toContain('Hello')
    expect(container.textContent).toContain('brochure')
  })

  it('returns undefined for non-richtext values', () => {
    const renderFn = createStaticRichTextRender(null)
    expect(renderFn('plain string', 'title', assetsSchema)).toBeUndefined()
  })
})
