import type { ReactNode } from 'react'

import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { AssetDeliveryRaw, AssetFieldValue } from '#fields/asset/types.js'

import { imageEditOptions } from '#cms/assets'
import { asset } from '#fields/asset/asset.js'
import { field } from '#schema'

import type { CachedResolve } from './resolve-external-fields.js'

import { resolveRichTextAssets } from './static-richtext.js'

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
      attrs: { id: IMG_ID, kind: 'image' },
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
          marks: [
            {
              type: 'link',
              attrs: {
                kind: 'asset',
                asset: { $asset: true, id: FILE_ID, kind: 'other' },
              },
            },
          ],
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
    caption: null,
    customMetadata: null,
    transform: null,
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
    caption: null,
    customMetadata: null,
    transform: null,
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
    caption: null,
    customMetadata: null,
    transform: null,
  },
}

/** Mirrors the renderer: resolve every marker the props carry, then render. */
async function renderField(
  value: Record<string, unknown>,
  cachedResolve: CachedResolve | null,
  schema = assetsSchema,
) {
  const props = { body: value }
  const propsSchema = field.object({ body: schema })
  const renderFn = await resolveRichTextAssets(
    props,
    propsSchema,
    cachedResolve,
  )
  return render(<>{renderFn(value, 'body', schema) as ReactNode}</>)
}

const imageDoc = {
  type: 'doc',
  content: [{ type: 'asset', attrs: { id: IMG_ID, kind: 'image' } }],
}

const CREDITED_ROW = {
  ...ROWS[IMG_ID]!,
  customMetadata: { copyright: 'Jane Doe' },
}

const resolveRows: CachedResolve = async () => [CREDITED_ROW]

afterEach(cleanup)

describe('resolveRichTextAssets', () => {
  it('resolves all markers of a field in one call and renders per kind', async () => {
    const cachedResolve = vi.fn<CachedResolve>(async (_name, input) => {
      const { value } = input as { value: AssetFieldValue[] }
      return value.map((m) => ROWS[m.id])
    })

    const { container } = await renderField(richDoc, cachedResolve)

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
    const link = container.querySelector('a')
    expect(link?.getAttribute('href')).toBe(`dl/${FILE_ID}`)
    expect(link?.textContent).toBe('brochure')
    // `download` is opt-in now, so an asset link opens inline by default.
    expect(link?.hasAttribute('download')).toBe(false)
    expect(container.textContent).not.toContain('Download')
    expect(container.textContent).toContain('Hello')
  })

  it('renders two placements of one asset at their own edits', async () => {
    const placement = (attrs: Record<string, unknown>) => ({
      type: 'asset',
      attrs: {
        id: IMG_ID,
        kind: 'image',
        ...attrs,
      },
    })
    const twice = {
      type: 'doc',
      content: [
        placement({}),
        placement({
          alt: 'Sideways',
          priority: true,
          image: { rotate: 90, focus: { x: 0.2, y: 0.7 } },
        }),
      ],
    }

    // Mirrors the backend: one row per requested variant, echoing its transform.
    const variantRow = (marker: AssetFieldValue) => {
      const transform = imageEditOptions(marker.image) || null
      return {
        ...ROWS[marker.id]!,
        transform,
        src: `signed/${marker.id}/${transform ?? 'base'}`,
      }
    }
    const cachedResolve = vi.fn<CachedResolve>(async (_name, input) =>
      (input as { value: AssetFieldValue[] }).value.map(variantRow),
    )

    const { container } = await renderField(twice, cachedResolve)
    const images = [...container.querySelectorAll('img')]

    expect(images).toHaveLength(2)
    expect(images[0]?.getAttribute('src')).toBe(`signed/${IMG_ID}/base`)
    expect(images[1]?.getAttribute('src')).toBe(
      `signed/${IMG_ID}/g:fp:0.3:0.2/rot:90`,
    )
    expect(images[0]?.style.objectPosition).toBe('')
    expect(images[1]?.style.objectPosition).toBe('30.00% 20.00%')

    expect(images[0]?.getAttribute('width')).toBe('800')
    expect(images[1]?.getAttribute('width')).toBe('500')
    expect(images[1]?.getAttribute('height')).toBe('800')

    expect(images[0]?.getAttribute('alt')).toBe('A photo')
    expect(images[1]?.getAttribute('alt')).toBe('Sideways')
    expect(images[0]?.getAttribute('loading')).toBe('lazy')
    expect(images[1]?.getAttribute('loading')).toBe('eager')
    expect(images[1]?.getAttribute('fetchpriority')).toBe('high')
  })

  it('renders a non-image node whose attributes carry an edit anyway', async () => {
    // Disagreeing keys would degrade it to a placeholder.
    const withStrayEdit = {
      type: 'doc',
      content: [
        {
          type: 'asset',
          attrs: { id: VID_ID, kind: 'video', image: { rotate: 90 } },
        },
      ],
    }
    const cachedResolve = vi.fn<CachedResolve>(async (_name, input) =>
      (input as { value: AssetFieldValue[] }).value.map((m) => ROWS[m.id]!),
    )

    const { container } = await renderField(withStrayEdit, cachedResolve)
    expect(container.querySelector('video')?.getAttribute('src')).toBe(
      `dl/${VID_ID}`,
    )
  })

  it('renders synchronously without any resolver call for asset-free content', async () => {
    const cachedResolve = vi.fn<CachedResolve>(async () => [])

    const { container } = await renderField(
      {
        type: 'doc',
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: 'Plain' }] },
        ],
      },
      cachedResolve,
    )

    expect(cachedResolve).not.toHaveBeenCalled()
    expect(container.textContent).toContain('Plain')
  })

  it('renders no media without a resolver', async () => {
    const { container } = await renderField(richDoc, null)

    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('video')).toBeNull()

    expect(container.querySelector('a')).toBeNull()
    expect(container.textContent).toContain('brochure')
  })

  it('drops the media when the resolver throws', async () => {
    const cachedResolve = vi.fn<CachedResolve>(() =>
      Promise.reject(new Error('offline')),
    )
    const { container } = await renderField(richDoc, cachedResolve)

    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('a')).toBeNull()
    expect(container.textContent).toContain('Hello')
    expect(container.textContent).toContain('brochure')
  })

  it('shows the row placeholder at its dimensions for an image that is not deliverable', async () => {
    const pending = { ...ROWS[IMG_ID]!, src: null, sources: [] }
    const { container } = await renderField(imageDoc, async () => [pending])

    const img = container.querySelector('img')
    expect(img?.getAttribute('src')).toMatch(/^data:image\/png/u)
    expect(img?.getAttribute('width')).toBe('800')
  })

  it('applies the placement map and renders its caption in a figure', async () => {
    const schema = field.richtext({
      nodeClasses: { assetFigure: 'fig', assetCaption: 'cap' },
      figure: true,
      assets: asset.placement({
        map: ({ altText, customMetadata }) => ({
          alt: `${altText} (mapped)`,
          caption: `(c) ${String(customMetadata?.['copyright'])}`,
        }),
      }),
    })

    const { container } = await renderField(imageDoc, resolveRows, schema)

    const figure = container.querySelector('figure.fig')
    expect(figure?.querySelector('img')?.getAttribute('alt')).toBe(
      'A photo (mapped)',
    )
    const caption = figure?.querySelector('figcaption.cap')
    expect(caption?.textContent).toBe('(c) Jane Doe')
    expect(caption?.hasAttribute('hidden')).toBe(false)
  })

  it('renders the unmapped asset when the placement map throws', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const schema = field.richtext({
      assets: asset.placement({
        map: () => {
          throw new Error('broken map')
        },
      }),
    })

    const { container } = await renderField(imageDoc, resolveRows, schema)

    expect(container.querySelector('img')?.getAttribute('alt')).toBe('A photo')
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })

  it('renders the stored links of a field without the link feature as their text', async () => {
    const linked = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Visit',
              marks: [
                {
                  type: 'link',
                  attrs: { kind: 'external', href: 'https://example.com' },
                },
              ],
            },
          ],
        },
      ],
    }
    const { container } = await renderField(
      linked,
      null,
      field.richtext({ features: ['bold', 'italic'] }),
    )
    expect(container.querySelector('a')).toBeNull()
    expect(container.textContent).toBe('Visit')
  })

  it('returns undefined for non-richtext values', async () => {
    const renderFn = await resolveRichTextAssets({}, undefined, null)
    expect(renderFn('plain string', 'title', assetsSchema)).toBeUndefined()
  })
})
