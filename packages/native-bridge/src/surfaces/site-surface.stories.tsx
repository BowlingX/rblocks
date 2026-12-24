import { useState } from 'react'

import type { LookupTransport } from '@rblocks/core/cms/lookups'

import { defineCollection, defineLookup, field } from '@rblocks/core/schema'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import * as z from 'zod'

import type { ComponentBatch, SchemaRef } from '#protocol'

import preview from '#.storybook/preview'
import {
  ASSET_METADATA,
  expectAssetMetadataAnswers,
} from '#__fixtures__/asset-metadata-story.js'
import { NativeLanguage } from '#__fixtures__/canvas-story.jsx'
import { demoDocumentTypes, demoRegistry } from '#__fixtures__/demo-document.js'
import { createNativePeer, type NativePeer } from '#__fixtures__/native-peer.js'
import { BridgeSession } from '#bridge'
import { SiteSurface } from '#surfaces'

import type { SitePreview } from './site-preview.js'

const meta = preview.meta({ title: 'Surfaces/SiteSurface' })

const seasons = defineLookup({
  name: 'seasons',
  value: z.string(),
  mode: 'list',
})

const trips = defineCollection({
  name: 'trips',
  label: 'Trips',
  titleField: 'title',
  defaultValues: () => ({ title: 'New trip' }),
  fields: z.object({
    title: field.string({ label: 'Title' }).min(1),
    season: field.lookup(seasons).optional(),
  }),
})

const COLLECTIONS = { trips }

const TRIPS: SchemaRef = { kind: 'collection', collection: 'trips' }

const SEASONS = [
  { value: 'summer', label: 'Summer' },
  { value: 'winter', label: 'Winter' },
]

const lookups = fn<LookupTransport>(async () => ({
  options: SEASONS,
  complete: true,
}))

const sitePreview = {
  open: fn<SitePreview['open']>(async () => 'https://site.test/trips/alps'),
  end: fn<SitePreview['end']>(async () => {}),
}

let peer: NativePeer | null = null

const current = () => {
  if (!peer) throw new Error('The site stories need a peer in beforeEach')
  return peer
}

const fresh = () => {
  peer = createNativePeer()
  lookups.mockClear()
  sitePreview.open.mockClear()
  sitePreview.end.mockClear()
}

function SiteStory({ withPreview }: { withPreview: boolean }) {
  return (
    <BridgeSession transport={current().transport} surface="site">
      <NativeLanguage>
        <SiteSurface
          registry={demoRegistry}
          collections={COLLECTIONS}
          documentTypes={demoDocumentTypes}
          assetMetadataSchema={ASSET_METADATA}
          lookups={lookups}
          preview={withPreview ? sitePreview : undefined}
          revision="v1:story"
        />
      </NativeLanguage>
    </BridgeSession>
  )
}

async function said(peer: NativePeer) {
  await waitFor(() => expect(peer.last('hello')).toBeDefined())
  return peer.last('hello')!
}

/** Says hello as a page that opens no routes, describes the site and answers the form, defaults and parsed value of an item and of a document type's properties. */
export const Described = meta.story({
  beforeEach: fresh,
  render: () => <SiteStory withPreview />,
  play: async () => {
    const peer = current()
    expect(await said(peer)).toMatchObject({ surface: 'site' })
    expect((await said(peer)).capabilities).not.toContain('navigation')
    expect(await peer.client.request('site.describe', {})).toMatchObject({
      revision: 'v1:story',
      locale: 'en',
      collections: [{ name: 'trips', label: 'Trips', titleField: 'title' }],
      documentTypes: [{ type: 'article' }, { type: 'landing' }],
      assetMetadata: true,
      preview: true,
    })
    expect(
      await peer.client.request('forms.describe', {
        schema: TRIPS,
      }),
    ).toMatchObject({
      form: { jsonSchema: { type: 'object' } },
      locale: 'en',
    })
    expect(
      await peer.client.request('forms.defaults', {
        schema: TRIPS,
        value: null,
      }),
    ).toEqual({ value: { title: 'New trip' } })
    expect(
      await peer.client.request('forms.parse', {
        schema: TRIPS,
        value: { title: '' },
      }),
    ).toEqual({
      issues: [expect.objectContaining({ path: ['title'] })],
      data: null,
    })
    expect(
      await peer.client.request('forms.defaults', {
        schema: { kind: 'documentType', type: 'article' },
        value: null,
      }),
    ).toMatchObject({ value: { title: 'Untitled' } })
    await expect(
      peer.client.request('forms.parse', {
        schema: { kind: 'collection', collection: 'missing' },
        value: {},
      }),
    ).rejects.toMatchObject({ code: 'not_found' })
  },
})

/** Reads and writes CSV of a collection, and loads a lookup only an item field uses once, in the mode native names. */
export const CsvAndLookups = meta.story({
  beforeEach: fresh,
  render: () => <SiteStory withPreview />,
  play: async () => {
    const peer = current()
    await said(peer)
    const read = await peer.client.request('csv.read', {
      collection: 'trips',
      text: 'title,season\nAlps,winter\n',
      reading: null,
      last: true,
    })
    expect(read).toMatchObject({
      items: [{ row: 1, data: { title: 'Alps', season: 'winter' } }],
      invalid: [],
    })
    expect(
      await peer.client.request('csv.write', {
        collection: 'trips',
        items: [
          {
            id: 'a1',
            createdAt: '2026-10-01T00:00:00Z',
            updatedAt: '2026-10-02T00:00:00Z',
            data: { title: 'Alps' },
          },
        ],
        header: false,
        richtext: 'json',
      }),
    ).toEqual({
      text: 'a1,2026-10-01T00:00:00Z,2026-10-02T00:00:00Z,Alps,\r\n',
    })
    const request = { lookup: 'seasons', mode: 'list', limit: 10 } as const
    expect(
      await peer.client.request('lookup.search', { ...request, query: 'sum' }),
    ).toEqual({ options: [SEASONS[0]] })
    expect(
      await peer.client.request('lookup.search', { ...request, query: 'win' }),
    ).toEqual({ options: [SEASONS[1]] })
    expect(lookups).toHaveBeenCalledOnce()
    expect(
      await peer.client.request('colors.resolve', { values: ['red'] }),
    ).toEqual({ colors: ['rgb(255, 0, 0)'] })
  },
})

/** Opens draft and live pages through the site's preview and ends draft preview; a site without one answers unsupported. */
export const Preview = meta.story({
  beforeEach: fresh,
  render: () => <SiteStory withPreview />,
  play: async () => {
    const peer = current()
    await said(peer)
    const target = {
      kind: 'item',
      collection: 'trips',
      itemId: '7d1e2f3a-4b5c-4d6e-8f9a-0b1c2d3e4f5a',
    } as const
    expect(
      await peer.client.request('site.preview', { target, live: false }),
    ).toEqual({ href: 'https://site.test/trips/alps' })
    expect(sitePreview.open).toHaveBeenCalledWith(target, false)
    expect(await peer.client.request('site.endPreview', {})).toEqual({})
    expect(sitePreview.end).toHaveBeenCalledOnce()
  },
})

/** Without a preview route or a sign-in, previews are unsupported. */
export const NoPreview = meta.story({
  beforeEach: fresh,
  render: () => <SiteStory withPreview={false} />,
  play: async () => {
    const peer = current()
    await said(peer)
    expect(await peer.client.request('site.describe', {})).toMatchObject({
      preview: false,
    })
    await expect(
      peer.client.request('site.endPreview', {}),
    ).rejects.toMatchObject({ code: 'unsupported' })
  },
})

function PreviewSwitch() {
  const [withPreview, setWithPreview] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setWithPreview(true)}>
        Add preview
      </button>
      <SiteStory withPreview={withPreview} />
    </>
  )
}

/** Says the site changed once the code that reloaded in place added a preview. */
export const ChangedWithAPreview = meta.story({
  beforeEach: fresh,
  render: () => <PreviewSwitch />,
  play: async ({ canvasElement }) => {
    const peer = current()
    await said(peer)
    expect(await peer.client.request('site.describe', {})).toMatchObject({
      preview: false,
    })
    await userEvent.click(within(canvasElement).getByRole('button'))
    await waitFor(() => expect(peer.all('site.changed')).toHaveLength(1))
    expect(await peer.client.request('site.describe', {})).toMatchObject({
      preview: true,
    })
  },
})

const BATCH: ComponentBatch = {
  types: ['banner', 'card', 'missing'],
  tile: { width: 160, height: 120 },
  columns: 2,
  viewport: 'tablet',
  colorScheme: 'dark',
  limit: 3000,
}

/** Draws a batch of component previews on a grid from the page's origin and answers once they show, soon after the others for one that renders without any height; the next batch and a clear answer a waiting one with every type late. */
export const ComponentPreviews = meta.story({
  beforeEach: fresh,
  render: () => <SiteStory withPreview />,
  play: async ({ canvasElement }) => {
    const peer = current()
    await said(peer)
    expect(await peer.client.request('components.render', BATCH)).toEqual({
      late: ['missing'],
    })
    const tiles = [
      ...canvasElement.querySelectorAll<HTMLElement>('[data-type]'),
    ]
    const boxes = tiles.map((tile) => {
      const { x, y, width, height } = tile.getBoundingClientRect()
      return [x, y, width, height]
    })
    expect(boxes).toEqual([
      [0, 0, 160, 120],
      [160, 0, 160, 120],
      [0, 120, 160, 120],
    ])
    expect(tiles[0]!.querySelector('iframe')!.style.width).toBe('768px')
    const asked = performance.now()
    expect(
      await peer.client.request('components.render', {
        ...BATCH,
        types: ['banner', 'price'],
      }),
    ).toEqual({ late: ['price'] })
    expect(performance.now() - asked).toBeLessThan(BATCH.limit / 2)
    const price = canvasElement.querySelector<HTMLIFrameElement>(
      '[data-type="price"] iframe',
    )
    expect(price?.contentDocument?.querySelector('body > *')).not.toBeNull()
    const replaced = peer.client.request('components.render', {
      ...BATCH,
      types: ['card'],
    })
    const cleared = peer.client.request('components.render', {
      ...BATCH,
      types: ['banner'],
    })
    await peer.client.request('components.clear', {})
    expect(await replaced).toEqual({ late: ['card'] })
    expect(await cleared).toEqual({ late: ['banner'] })
    await waitFor(() =>
      expect(canvasElement.querySelector('[data-type]')).toBeNull(),
    )
  },
})

/** Describes the site's own asset metadata, and says the site changed once native switched the language. */
export const AssetMetadata = meta.story({
  beforeEach: fresh,
  render: () => <SiteStory withPreview />,
  play: async () => {
    const peer = current()
    await said(peer)
    await expectAssetMetadataAnswers(peer)
  },
})
