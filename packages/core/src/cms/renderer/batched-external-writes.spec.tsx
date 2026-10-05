import type { ReactNode } from 'react'

import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'

import {
  ASSET_RESOLVER_NAME,
  type AssetDelivery,
  asset,
  createEditorAssetPreview,
  createEditorAssetResolver,
} from '#fields'
import { type PropsOf, defineComponent, field } from '#schema'

import { type SchemaRegistry, createPageDocument } from '../document.js'
import {
  composeResolveAction,
  createExternalDataStore,
} from '../external-data/index.js'
import { type ComponentRegistry, PageRenderer } from './index.js'

const slideSchema = defineComponent({
  type: 'slide',
  props: field.object({
    image: asset({ label: 'Background image', accept: ['image'] }),
    title: field.string({ label: 'Title' }),
  }),
  defaultValues: () => ({ image: null, title: '' }),
})

const carouselSchema = defineComponent({
  type: 'carousel',
  slots: { slides: { label: 'Slides', allowedTypes: [slideSchema] } },
  props: field.object({ autoplay: field.boolean({ label: 'Autoplay' }) }),
  defaultValues: () => ({ autoplay: true }),
})

const testRegistry = {
  slide: slideSchema,
  carousel: carouselSchema,
} satisfies SchemaRegistry

type SlideProps = PropsOf<typeof slideSchema>
type CarouselProps = PropsOf<typeof carouselSchema>

function SlideComponent({ image, title }: SlideProps) {
  const delivery = image?.data as AssetDelivery<unknown> | undefined
  return (
    <section>
      {delivery?.src ? (
        <span data-testid={`src-${title}`}>{delivery.src}</span>
      ) : null}
    </section>
  )
}

function CarouselComponent({ slots }: CarouselProps) {
  return <div>{slots.slides as ReactNode}</div>
}

const componentRegistry: ComponentRegistry<typeof testRegistry> = {
  slide: { schema: slideSchema, component: SlideComponent },
  carousel: { schema: carouselSchema, component: CarouselComponent },
}

const proxyBase = '/api/assets'

const resolve = composeResolveAction(undefined, [
  {
    name: ASSET_RESOLVER_NAME,
    adapter: createEditorAssetResolver({ proxyBase }),
  },
])

const previews = {
  [ASSET_RESOLVER_NAME]: createEditorAssetPreview({ proxyBase }),
}

const titles = ['a', 'b', 'c']
const assetIds = [
  '019fb42f-6344-7491-ad78-b39192cf21f1',
  '019fb42f-6344-7491-ad78-b39192cf21f2',
  '019fb42f-6344-7491-ad78-b39192cf21f3',
]

function marker(id: string) {
  return { $asset: true as const, kind: 'image' as const, id }
}

function setup() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: testRegistry })
  const carouselId = doc.addNode('root', 'carousel', { autoplay: true })
  const slideIds = titles.map((title) =>
    doc.addNode(`${carouselId}:slides`, 'slide', { image: null, title }),
  )
  const store = createExternalDataStore({ doc, resolve, previews })

  render(
    <PageRenderer
      doc={doc}
      registry={componentRegistry}
      externalDataStore={store}
      editorMode
    />,
  )

  return { ydoc, doc, slideIds, store }
}

async function flush() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(600)
  })
}

function expectEverySlideRendered() {
  titles.forEach((title, i) => {
    expect(screen.queryByTestId(`src-${title}`)?.textContent).toContain(
      assetIds[i],
    )
  })
}

describe('one transaction writing external fields on sibling nodes', () => {
  const stores = new Set<ReturnType<typeof setup>['store']>()

  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    for (const store of stores) store.dispose()
    stores.clear()
    cleanup()
    vi.useRealTimers()
  })

  it('resolves the asset of every node written locally', async () => {
    const { doc, slideIds, store } = setup()
    stores.add(store)
    await flush()

    await act(async () => {
      doc.ydoc.transact(() => {
        slideIds.forEach((id, i) => {
          doc.setNodeField(id!, 'image', marker(assetIds[i]!))
        })
      })
    })
    await flush()

    expectEverySlideRendered()
  })

  it('resolves the asset of every node written by a remote peer', async () => {
    const { ydoc, slideIds, store } = setup()
    stores.add(store)
    await flush()

    const remoteYdoc = new Y.Doc()
    Y.applyUpdate(remoteYdoc, Y.encodeStateAsUpdate(ydoc))
    const remoteDoc = createPageDocument({
      ydoc: remoteYdoc,
      registry: testRegistry,
    })
    remoteYdoc.transact(() => {
      slideIds.forEach((id, i) => {
        remoteDoc.setNodeField(id!, 'image', marker(assetIds[i]!))
      })
    })

    await act(async () => {
      Y.applyUpdate(
        ydoc,
        Y.encodeStateAsUpdate(remoteYdoc, Y.encodeStateVector(ydoc)),
      )
    })
    await flush()

    expectEverySlideRendered()
  })
})
