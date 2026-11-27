import type { LookupTransport } from '@rblocks/core/cms/lookups'

import {
  type ExternalResolver,
  createExternalDataStore,
} from '@rblocks/core/cms'
import { resolveActionFrom } from '@rblocks/core/internal/cms/__tests__/resolver-helpers.js'
import { expect, fn, waitFor } from 'storybook/test'

import preview from '#.storybook/preview'
import {
  ASSET_METADATA,
  expectAssetMetadataAnswers,
} from '#__fixtures__/asset-metadata-story.js'
import { canvasStories, surfaceStories } from '#__fixtures__/canvas-story.jsx'
import {
  createPriceDocument,
  createQuoteDocument,
  demoRegistry,
  firstText,
} from '#__fixtures__/demo-document.js'
import { type NativePeer } from '#__fixtures__/native-peer.js'
import { CanvasSurface } from '#surfaces'

const meta = preview.meta({
  title: 'Surfaces/CanvasSurface/Inspector',
  parameters: { layout: 'fullscreen' },
})

const hotels: LookupTransport = (request) =>
  Promise.resolve({
    options:
      request.op === 'search'
        ? [{ value: 'h1', label: `Hotel ${request.query}` }]
        : request.values.map((value) => ({
            value,
            label: `Hotel ${String(value)}`,
          })),
    complete: true,
  })

const withLookups = surfaceStories(createQuoteDocument, 'canvas', ({ doc }) => (
  <CanvasSurface doc={doc} registry={demoRegistry} lookups={hotels} />
))

const plain = canvasStories(createQuoteDocument)

const products = fn<ExternalResolver>(async (inputs) =>
  inputs.map((input) => `Price of ${(input as { sku: string }).sku}`),
)

const priced = surfaceStories(
  () => {
    const story = createPriceDocument()
    const resolve = resolveActionFrom({ products })
    const store = createExternalDataStore({ doc: story.doc, resolve })
    return { ...story, store }
  },
  'canvas',
  ({ doc, store }) => (
    <CanvasSurface
      doc={doc}
      registry={demoRegistry}
      externalDataStore={store}
    />
  ),
)

const withAssetMetadata = surfaceStories(
  createQuoteDocument,
  'canvas',
  ({ doc }) => (
    <CanvasSurface
      doc={doc}
      registry={demoRegistry}
      assetMetadataSchema={ASSET_METADATA}
    />
  ),
)

async function describeQuote(peer: NativePeer, nodeId: string) {
  await waitFor(() => expect(peer.last('overlay')).toBeDefined())
  const { form, locale } = await peer.client.request('inspector.describe', {
    nodeId,
  })
  expect(locale).toBe('en')
  return form
}

/** Describes a node's form, streams its props while native watches it without repeating the describe reply, each value with the seq of the last update it took, validates and writes edits as undo steps, streams an invalid value held back as pending until native watches again, runs lookups and resolves colors. */
export const Inspect = meta.story({
  beforeEach: withLookups.fresh({ input: 'touch' }),
  render: withLookups.render,
  play: async () => {
    const { peer, ids, doc } = withLookups.current()
    const form = await describeQuote(peer, ids.quote)
    expect(form).toMatchObject({
      type: 'quote',
      title: 'Quote',
      uiSchema: {
        align: {
          'ui:enumNames': [
            { svg: expect.stringMatching(/^<svg /u) },
            { svg: expect.stringMatching(/^<svg /u) },
          ],
        },
      },
      value: { author: 'Ada', align: 'start' },
    })
    await expect(
      peer.client.request('inspector.describe', { nodeId: 'missing' }),
    ).rejects.toMatchObject({ code: 'not_found' })

    await peer.client.emit('inspector.watch', { nodeId: ids.quote })
    doc.updateNode(ids.quote, { author: 'Ann' })
    await waitFor(() =>
      expect(peer.last('inspector.value')).toMatchObject({
        value: { author: 'Ann' },
        updateSeq: null,
      }),
    )
    const value = form!.value
    expect(
      await peer.client.request('inspector.update', {
        nodeId: ids.quote,
        value: { ...value, author: 'Grace' },
        path: ['author'],
        seq: 1,
      }),
    ).toEqual({ issues: [], pending: false })
    await waitFor(() =>
      expect(peer.last('inspector.value')).toMatchObject({
        nodeId: ids.quote,
        value: { author: 'Grace' },
        pending: false,
        updateSeq: 1,
      }),
    )
    expect(peer.all('inspector.value')).toHaveLength(2)
    expect(await peer.client.request('history.undo', {})).toEqual({
      ran: true,
    })
    await waitFor(() =>
      expect(peer.last('inspector.value')).toMatchObject({
        value: { author: 'Ada' },
        updateSeq: 1,
      }),
    )

    const invalid = { ...value, author: 'A' }
    const { issues } = await peer.client.request('inspector.validate', {
      nodeId: ids.quote,
      value: invalid,
    })
    expect(issues).toEqual([
      expect.objectContaining({ code: 'too_small', path: ['author'] }),
    ])
    expect(
      await peer.client.request('inspector.update', {
        nodeId: ids.quote,
        value: invalid,
        path: ['author'],
        seq: 2,
      }),
    ).toMatchObject({ pending: true })
    await waitFor(() =>
      expect(peer.last('inspector.value')).toMatchObject({
        value: { author: 'A' },
        pending: true,
        updateSeq: 2,
      }),
    )
    expect(doc.getNodeProps(ids.quote)).toMatchObject({ author: 'Ada' })
    await peer.client.emit('inspector.watch', { nodeId: ids.quote })
    await waitFor(() =>
      expect(peer.last('inspector.value')).toMatchObject({
        value: { author: 'Ada' },
        pending: false,
      }),
    )

    await peer.client.emit('inspector.watch', { nodeId: null })
    const streamed = peer.all('inspector.value').length
    await peer.client.request('inspector.update', {
      nodeId: ids.quote,
      value: { ...value, author: 'Ida' },
      path: ['author'],
      seq: 3,
    })
    expect(peer.all('inspector.value')).toHaveLength(streamed)

    expect(
      await peer.client.request('lookup.search', {
        lookup: 'hotels',
        mode: 'search',
        query: 'Ritz',
        limit: 10,
      }),
    ).toEqual({ options: [{ value: 'h1', label: 'Hotel Ritz' }] })
    expect(
      await peer.client.request('lookup.resolve', {
        lookup: 'hotels',
        mode: 'search',
        values: ['h2'],
      }),
    ).toEqual({ options: [{ value: 'h2', label: 'Hotel h2' }] })
    await expectThemeColors(peer)
  },
})

/** Resolves color values against the page's theme variables, values that follow the element they are used on as null, and reports a variable's change. */
async function expectThemeColors(peer: NativePeer) {
  const root = document.documentElement.style
  root.setProperty('--brand', '#4f46e5')
  root.setProperty('--veil', 'rgb(0 0 0 / 25%)')
  try {
    expect(
      await peer.client.request('colors.resolve', {
        values: [
          'var(--brand)',
          'var(--veil)',
          'red',
          'oklch(70% 0.1 200)',
          'var(--missing, #ff0000)',
          'var(--missing)',
          'currentColor',
          'inherit',
          'nonsense',
        ],
      }),
    ).toEqual({
      colors: [
        'rgb(79, 70, 229)',
        'rgba(0, 0, 0, 0.25)',
        'rgb(255, 0, 0)',
        'rgb(64, 177, 183)',
        'rgb(255, 0, 0)',
        null,
        null,
        null,
        null,
      ],
    })
    expect(document.querySelector('rblocks-color-probe')).toBeNull()
    root.setProperty('--brand', '#818cf8')
    await waitFor(() =>
      expect(peer.last('colors.changed')).toEqual({
        values: ['var(--brand)'],
        colors: ['rgb(129, 140, 248)'],
      }),
    )
  } finally {
    root.removeProperty('--brand')
    root.removeProperty('--veil')
  }
}

/** Gives each richtext placeholder the start of its field's text and streams it again once typing inside the field has paused, also on a form it holds back. */
export const TextPreviews = meta.story({
  beforeEach: plain.fresh(),
  render: plain.render,
  play: async () => {
    const { peer, ids, doc } = plain.current()
    const form = await describeQuote(peer, ids.quote)
    expect(form!.value).toMatchObject({
      heading: { type: 'doc', $rt: true, text: 'Quoted heading' },
      note: { type: 'doc', $rt: true, text: '' },
    })
    await peer.client.emit('inspector.watch', { nodeId: ids.quote })
    firstText(doc, ids.quote, 'heading').insert(0, 'Misheard: ')
    await waitFor(() =>
      expect(peer.last('inspector.value')).toMatchObject({
        value: { heading: { text: 'Misheard: Quoted heading' } },
        pending: false,
      }),
    )
    firstText(doc, ids.quote, 'heading').insert(0, 'Again ')
    await waitFor(() =>
      expect(peer.last('inspector.value')).toMatchObject({
        value: { heading: { text: 'Again Misheard: Quoted heading' } },
        pending: false,
      }),
    )
    expect(
      await peer.client.request('inspector.update', {
        nodeId: ids.quote,
        value: { ...form!.value, author: 'A' },
        path: ['author'],
        seq: 1,
      }),
    ).toMatchObject({ pending: true })
    firstText(doc, ids.quote, 'heading').insert(0, 'Held: ')
    await waitFor(() =>
      expect(peer.last('inspector.value')).toMatchObject({
        value: {
          author: 'A',
          heading: { text: 'Held: Again Misheard: Quoted heading' },
        },
        pending: true,
      }),
    )
  },
})

/** Says the described forms are stale when native switches the language, and refuses edits while editing is off; without lookups or external data it answers lookups and refreshes `unsupported`. */
export const LanguageAndEditing = meta.story({
  beforeEach: plain.fresh(),
  render: plain.renderLocalized,
  play: async () => {
    const { peer, ids } = plain.current()
    const form = await describeQuote(peer, ids.quote)
    await peer.client.request('configure', {
      ...peer.configuration,
      locale: 'de-DE',
      readOnly: true,
    })
    await waitFor(() => expect(peer.all('inspector.invalidated')).toEqual([{}]))
    expect(
      await peer.client.request('inspector.describe', { nodeId: ids.quote }),
    ).toMatchObject({ form: { type: 'quote' }, locale: 'de' })
    await expect(
      peer.client.request('inspector.update', {
        nodeId: ids.quote,
        value: form!.value,
        path: null,
        seq: 1,
      }),
    ).rejects.toMatchObject({ code: 'read_only' })
    await expect(
      peer.client.request('lookup.search', {
        lookup: 'hotels',
        mode: 'search',
        query: '',
        limit: 10,
      }),
    ).rejects.toMatchObject({ code: 'unsupported' })
    await expect(
      peer.client.request('inspector.refreshExternal', {
        nodeId: ids.quote,
        path: null,
      }),
    ).rejects.toMatchObject({ code: 'unsupported' })
  },
})

/** Describes a node's external fields with its form, streams them from their state at the watch on, and loads them again, one by its path or all of the node's. */
export const ExternalFields = meta.story({
  beforeEach: priced.fresh(),
  render: priced.render,
  play: async () => {
    const { peer, ids } = priced.current()
    await waitFor(() => expect(peer.last('overlay')).toBeDefined())
    const resolved = {
      nodeId: ids.price,
      inScope: true,
      fields: [{ path: ['product'], status: 'resolved' }],
      stale: [],
      items: [],
    }
    await waitFor(async () =>
      expect(
        await peer.client.request('inspector.describe', { nodeId: ids.price }),
      ).toMatchObject({ external: resolved }),
    )
    await peer.client.emit('inspector.watch', { nodeId: ids.price })
    await waitFor(() =>
      expect(peer.last('inspector.external')).toEqual(resolved),
    )
    const refresh = async (path: string[] | null) => {
      products.mockClear()
      expect(
        await peer.client.request('inspector.refreshExternal', {
          nodeId: ids.price,
          path,
        }),
      ).toEqual({})
      await waitFor(() =>
        expect(products).toHaveBeenCalledWith(
          expect.anything(),
          expect.objectContaining({ refresh: true }),
        ),
      )
    }
    await refresh(['product'])
    await refresh(null)
  },
})

/** Describes and validates the site's own asset metadata for native's asset library, describing it anew once the language changed. */
export const AssetMetadata = meta.story({
  beforeEach: withAssetMetadata.fresh(),
  render: withAssetMetadata.renderLocalized,
  play: async () => {
    const { peer } = withAssetMetadata.current()
    await waitFor(() => expect(peer.last('overlay')).toBeDefined())
    await expectAssetMetadataAnswers(peer)
  },
})

/** A site without its own asset metadata has no form and no issues. */
export const NoAssetMetadata = meta.story({
  beforeEach: plain.fresh(),
  render: plain.render,
  play: async () => {
    const { peer } = plain.current()
    await waitFor(() => expect(peer.last('overlay')).toBeDefined())
    expect(await peer.client.request('assets.describeMetadata', {})).toEqual({
      form: null,
      locale: 'en',
    })
    expect(
      await peer.client.request('assets.validateMetadata', { value: {} }),
    ).toEqual({ issues: [] })
  },
})
