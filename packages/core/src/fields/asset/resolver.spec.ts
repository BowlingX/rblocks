import { describe, expect, it, vi } from 'vitest'

import { assetVariantKey } from '#cms/assets'

import type { AssetDeliveryRaw, AssetFieldValue } from './types.js'

import {
  createAssetResolver,
  createEditorAssetPreview,
  createEditorAssetResolver,
  type AssetPreviewEnrichment,
  type FetchAssetDelivery,
  type FetchAssetPreviews,
} from './resolver.js'

function row(id: string, transform: string | null = null): AssetDeliveryRaw {
  const suffix = transform ? `?t=${transform}` : ''
  return {
    id,
    kind: 'image',
    mimeType: 'image/png',
    width: 100,
    height: 50,
    thumbhash: null,
    src: `signed/${id}${suffix}`,
    sources: [{ width: 800, url: `signed/${id}/800${suffix}` }],
    downloadUrl: null,
    altText: `alt ${id}`,
    customMetadata: null,
    transform,
  }
}

/** Mirrors the transport: rows keyed by variant, skipping unknown ids. */
function deliveryStub(missing: string[] = []) {
  return vi.fn<FetchAssetDelivery>(async (requests) => {
    const map = new Map<string, AssetDeliveryRaw>()
    for (const { id, transform } of requests) {
      if (missing.includes(id)) continue
      map.set(assetVariantKey(id, transform), row(id, transform ?? null))
    }
    return map
  })
}

const marker = (id: string): AssetFieldValue => ({
  $asset: true,
  id,
  kind: 'image',
})

describe('createAssetResolver', () => {
  it('batches ids across inputs by config and maps back to shape', async () => {
    const fetchDelivery = deliveryStub(['gone'])
    const resolver = createAssetResolver(fetchDelivery)
    const config = { image: { widths: [400] } }

    const out = await resolver(
      [
        { value: marker('a'), config },
        { value: [marker('b'), marker('c')], config },
        { value: marker('gone'), config },
      ],
      { signal: new AbortController().signal },
    )

    expect(fetchDelivery).toHaveBeenCalledTimes(1)
    const [requests] = fetchDelivery.mock.calls[0]!
    expect(new Set(requests.map((r) => r.id))).toEqual(
      new Set(['a', 'b', 'c', 'gone']),
    )

    expect((out[0] as AssetDeliveryRaw).id).toBe('a')
    expect(out[1]).toHaveLength(2)
    expect((out[1] as AssetDeliveryRaw[])[1]?.id).toBe('c')
    // a missing id falls back to a layout-only row (no src)
    expect((out[2] as AssetDeliveryRaw).src).toBeNull()
    expect((out[2] as AssetDeliveryRaw).id).toBe('gone')
  })

  it('fetches once per distinct config', async () => {
    const fetchDelivery = deliveryStub()
    const resolver = createAssetResolver(fetchDelivery)
    await resolver(
      [
        { value: marker('a'), config: { image: { widths: [400] } } },
        { value: marker('b'), config: { image: { widths: [800] } } },
      ],
      { signal: new AbortController().signal },
    )
    expect(fetchDelivery).toHaveBeenCalledTimes(2)
  })

  it('keeps rows from different configs apart for the same asset id', async () => {
    const fetchDelivery = vi.fn<FetchAssetDelivery>(
      async (requests, config) => {
        const map = new Map<string, AssetDeliveryRaw>()
        const widths = config?.image?.widths?.join(',') ?? 'default'
        for (const { id, transform } of requests) {
          map.set(assetVariantKey(id, transform), {
            ...row(id, transform ?? null),
            src: `signed/${id}?widths=${widths}`,
          })
        }
        return map
      },
    )
    const resolver = createAssetResolver(fetchDelivery)

    const out = await resolver(
      [
        { value: marker('a'), config: { image: { widths: [640, 1280] } } },
        { value: marker('a'), config: { image: { widths: [400] } } },
      ],
      { signal: new AbortController().signal },
    )

    expect((out[0] as AssetDeliveryRaw).src).toBe('signed/a?widths=640,1280')
    expect((out[1] as AssetDeliveryRaw).src).toBe('signed/a?widths=400')
  })

  // Two fields on one page can reference the same asset with different edits.
  // Every input for one resolver arrives in a single batch, so collapsing them
  // by id would hand both placements the same rendition, and the editor would
  // still look right, because it builds its rows locally.
  it('keeps two edits of one asset apart within a single batch', async () => {
    const fetchDelivery = deliveryStub()
    const resolver = createAssetResolver(fetchDelivery)
    const config = { image: { widths: [400] } }
    const cropped = (id: string, x: number): AssetFieldValue => ({
      ...marker(id),
      image: { crop: { x, y: 0, width: 0.5, height: 1 } },
    })

    const out = await resolver(
      [
        { value: cropped('a', 0), config },
        { value: cropped('a', 0.5), config },
        { value: marker('a'), config },
      ],
      { signal: new AbortController().signal },
    )

    const [requests] = fetchDelivery.mock.calls[0]!
    expect(requests).toEqual([
      { id: 'a', transform: 'c:0.5:0:fp:0.25:0.5' },
      { id: 'a', transform: 'c:0.5:0:fp:0.75:0.5' },
      { id: 'a' },
    ])

    const srcs = (out as AssetDeliveryRaw[]).map((raw) => raw.src)
    expect(new Set(srcs).size).toBe(3)
    expect(srcs[2]).toBe('signed/a')
  })

  it('asks for one rendition set when two placements share an edit', async () => {
    const fetchDelivery = deliveryStub()
    const resolver = createAssetResolver(fetchDelivery)
    const value: AssetFieldValue = { ...marker('a'), image: { rotate: 90 } }

    const out = await resolver([{ value }, { value }], {
      signal: new AbortController().signal,
    })

    expect(fetchDelivery.mock.calls[0]![0]).toEqual([
      { id: 'a', transform: 'rot:90' },
    ])
    expect((out[0] as AssetDeliveryRaw).src).toBe(
      (out[1] as AssetDeliveryRaw).src,
    )
  })
})

describe('createEditorAssetResolver', () => {
  it('builds proxy urls for images and download urls for every kind', async () => {
    const resolver = createEditorAssetResolver({ proxyBase: '/api/assets' })
    const out = await resolver(
      [
        {
          value: {
            $asset: true,
            id: 'a',
            kind: 'image',
            width: 10,
            height: 5,
            thumbhash: 'h',
          },
          config: { image: { widths: [400, 800] } },
        },
        { value: { $asset: true, id: 'v', kind: 'video' } },
      ],
      { signal: new AbortController().signal },
    )

    const image = out[0] as AssetDeliveryRaw
    expect(image.width).toBe(10)
    expect(image.thumbhash).toBe('h')
    expect(image.sources).toHaveLength(2)
    expect(image.src).toBe('/api/assets/a/proxy/w:800')
    expect(image.downloadUrl).toBe('/api/assets/a/download')

    const video = out[1] as AssetDeliveryRaw
    expect(video.src).toBeNull()
    expect(video.downloadUrl).toBe('/api/assets/v/download')
  })

  it('merges enrichment from one deduped previews fetch without touching urls', async () => {
    const enrichment: AssetPreviewEnrichment = {
      mimeType: 'image/png',
      width: 4032,
      height: 3024,
      thumbhash: 'fresh',
      altText: 'A photo',
      customMetadata: { copyright: 'ACME' },
    }
    const fetchPreviews = vi.fn<FetchAssetPreviews>(async (ids) => {
      const map = new Map<string, AssetPreviewEnrichment>()
      for (const id of ids) map.set(id, enrichment)
      return map
    })
    const resolver = createEditorAssetResolver({
      proxyBase: '/api/assets',
      fetchPreviews,
    })

    const out = await resolver(
      [
        { value: marker('a'), config: { image: { widths: [800] } } },
        { value: [marker('a'), marker('b')] },
      ],
      { signal: new AbortController().signal },
    )

    expect(fetchPreviews).toHaveBeenCalledTimes(1)
    expect(fetchPreviews.mock.calls[0]![0]).toEqual(['a', 'b'])

    const single = out[0] as AssetDeliveryRaw
    expect(single.src).toBe('/api/assets/a/proxy/w:800')
    expect(single.altText).toBe('A photo')
    expect(single.mimeType).toBe('image/png')
    expect(single.customMetadata).toEqual({ copyright: 'ACME' })
    expect(single.width).toBe(4032)
    expect(single.thumbhash).toBe('fresh')
  })

  it('degrades to local rows when the previews fetch fails', async () => {
    const fetchPreviews = vi.fn<FetchAssetPreviews>(() =>
      Promise.reject(new Error('offline')),
    )
    const resolver = createEditorAssetResolver({
      proxyBase: '/api/assets',
      fetchPreviews,
    })

    const out = await resolver([{ value: marker('a') }], {
      signal: new AbortController().signal,
    })

    const row = out[0] as AssetDeliveryRaw
    expect(row.src).toContain('/api/assets/a/proxy')
    expect(row.altText).toBeNull()
  })

  it('skips the previews fetch when no markers are present', async () => {
    const fetchPreviews = vi.fn<FetchAssetPreviews>(async () => new Map())
    const resolver = createEditorAssetResolver({ fetchPreviews })

    const out = await resolver([{ value: null }, { value: [] }], {
      signal: new AbortController().signal,
    })

    expect(fetchPreviews).not.toHaveBeenCalled()
    expect(out).toEqual([null, []])
  })
})

describe('createEditorAssetPreview', () => {
  it('matches the resolver’s local rows for single and array shapes', async () => {
    const preview = createEditorAssetPreview({ proxyBase: '/api/assets' })
    const resolver = createEditorAssetResolver({ proxyBase: '/api/assets' })
    const config = { image: { widths: [400] } }

    const single = preview(marker('a'), config)
    const many = preview([marker('a'), marker('v')], config)
    const resolved = await resolver(
      [
        { value: marker('a'), config },
        { value: [marker('a'), marker('v')], config },
      ],
      { signal: new AbortController().signal },
    )

    expect(single).toEqual(resolved[0])
    expect(many).toEqual(resolved[1])
    expect(preview(null, config)).toBeNull()
  })

  // Otherwise `map` runs against a metadata-less row on every placement edit.
  it('fills altText and customMetadata from what is already known', () => {
    const preview = createEditorAssetPreview({
      proxyBase: '/api/assets',
      readEnrichment: (id) =>
        id === 'known'
          ? {
              mimeType: 'image/png',
              width: 800,
              height: 600,
              thumbhash: 'h',
              altText: 'A cat',
              customMetadata: { copyright: '© me' },
            }
          : undefined,
    })

    const [known, unknown] = preview([marker('known'), marker('other')], {
      image: { widths: [400] },
    }) as AssetDeliveryRaw[]

    expect(known).toMatchObject({
      altText: 'A cat',
      customMetadata: { copyright: '© me' },
      mimeType: 'image/png',
      width: 800,
      height: 600,
    })
    expect(unknown).toMatchObject({ altText: null, customMetadata: null })
  })
})
