// fallow-ignore-file code-duplication
// spec-local component schemas intentionally match other spec shapes

import type * as z from 'zod'

import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'

import {
  type PropsOf,
  defineComponent,
  defineResolverInput,
  field,
} from '#schema'

import { type SchemaRegistry, createPageDocument } from '../document.js'
import {
  type ResolveAction,
  createExternalDataStore,
} from '../external-data/index.js'
import { type ComponentRegistry, PageRenderer } from './index.js'

interface ImageMeta {
  alt: string
  width: number
}

interface Product {
  name: string
  price: number
}

const imageInput = defineResolverInput<ImageMeta>()({
  name: 'image',
  input: field.object({ url: field.string({ label: 'URL' }) }),
})

const productInput = defineResolverInput<Product>()({
  name: 'product',
  input: field.object({ productId: field.string({ label: 'ID' }) }),
})

const blockListSchema = defineComponent({
  type: 'blockList',
  props: field.object({
    blocks: field.array(
      field.union(
        [
          field.object({
            text: field.string({ label: 'Text' }),
          }),
          field.object({
            image: field.external(imageInput),
          }),
          field.object({
            product: field.external(productInput),
          }),
        ],
        { label: 'Block', optionLabels: ['Text', 'Image', 'Product'] },
      ),
    ),
  }),
  defaultValues: () => ({ blocks: [] }),
})

type RenderedProps = PropsOf<typeof blockListSchema>
type RenderedBlock = RenderedProps['blocks'][number]

type StoredProps = z.input<typeof blockListSchema.props>
type StoredBlock = StoredProps['blocks'][number]

const testRegistry = {
  blockList: blockListSchema,
} satisfies SchemaRegistry

function isTextBlock(
  b: RenderedBlock,
): b is Extract<RenderedBlock, { text: string }> {
  return 'text' in b
}
function isImageBlock(
  b: RenderedBlock,
): b is Extract<RenderedBlock, { image: unknown }> {
  return 'image' in b
}
function isProductBlock(
  b: RenderedBlock,
): b is Extract<RenderedBlock, { product: unknown }> {
  return 'product' in b
}

function BlockList({ blocks }: RenderedProps) {
  return (
    <div data-testid="blocks">
      {blocks.map((block, i) => {
        if (isTextBlock(block)) {
          return (
            <div key={i} data-testid={`block-${i}`} data-variant="text">
              {block.text}
            </div>
          )
        }
        if (isImageBlock(block)) {
          return (
            <div key={i} data-testid={`block-${i}`} data-variant="image">
              <span data-testid={`block-${i}-image-status`}>
                {block.image.status}
              </span>
              <span data-testid={`block-${i}-image-alt`}>
                {block.image.status === 'resolved' ? block.image.data?.alt : ''}
              </span>
            </div>
          )
        }
        if (isProductBlock(block)) {
          return (
            <div key={i} data-testid={`block-${i}`} data-variant="product">
              <span data-testid={`block-${i}-product-status`}>
                {block.product.status}
              </span>
              <span data-testid={`block-${i}-product-name`}>
                {block.product.status === 'resolved'
                  ? block.product.data?.name
                  : ''}
              </span>
            </div>
          )
        }
        return null
      })}
    </div>
  )
}

const componentRegistry: ComponentRegistry<typeof testRegistry> = {
  blockList: { schema: blockListSchema, component: BlockList },
}

function makeResolve(): ResolveAction {
  return async (requests) =>
    Promise.all(
      requests.map(async ({ resolver, inputs }) => {
        if (resolver === 'image') {
          return {
            data: inputs.map((input) => {
              const { url } = input as { url: string }
              return { alt: `alt for ${url}`, width: 100 }
            }),
          }
        }
        if (resolver === 'product') {
          return {
            data: inputs.map((input) => {
              const { productId } = input as { productId: string }
              return { name: `Product ${productId}`, price: 99 }
            }),
          }
        }
        throw new Error(`Unknown resolver: ${resolver}`)
      }),
    )
}

function setupAndRender(initialBlocks: StoredBlock[]) {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: testRegistry })
  const listId = doc.addNode('root', 'blockList', { blocks: initialBlocks })
  const store = createExternalDataStore({
    doc,
    resolve: makeResolve(),
    debounceMs: 0,
  })
  store.fetchAll()
  render(
    <PageRenderer
      doc={doc}
      registry={componentRegistry}
      externalDataStore={store}
    />,
  )
  return { doc, listId, store }
}

function getStoredProps(
  doc: ReturnType<typeof setupAndRender>['doc'],
  listId: string,
): StoredProps {
  const node = doc.getNode(listId)
  if (!node?.props) throw new Error('list props not available')
  return node.props as unknown as StoredProps
}

async function flushTimers() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(20)
  })
}

type Setup = ReturnType<typeof setupAndRender>
const activeSetups = new Set<Setup>()
function track<T extends Setup>(s: T): T {
  activeSetups.add(s)
  return s
}

describe('union variant switch with external fields', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    for (const s of activeSetups) s.store.dispose()
    activeSetups.clear()
    cleanup()
    vi.useRealTimers()
  })

  it('renders only the active variant after switching from image to product', async () => {
    const { doc, listId } = track(
      setupAndRender([{ image: { url: 'cat.png' } }]),
    )
    await flushTimers()

    expect(screen.getByTestId('block-0').dataset['variant']).toBe('image')
    expect(screen.getByTestId('block-0-image-status').textContent).toBe(
      'resolved',
    )
    expect(screen.getByTestId('block-0-image-alt').textContent).toBe(
      'alt for cat.png',
    )

    await act(async () => {
      const props = getStoredProps(doc, listId)
      props.blocks[0] = { product: { productId: 'P1' } }
    })
    await flushTimers()

    const block = screen.getByTestId('block-0')
    expect(block.dataset['variant']).toBe('product')
    expect(screen.getByTestId('block-0-product-status').textContent).toBe(
      'resolved',
    )
    expect(screen.getByTestId('block-0-product-name').textContent).toBe(
      'Product P1',
    )
    expect(screen.queryByTestId('block-0-image-status')).toBeNull()
  })

  it('clears the previous variant fields from props on switch', async () => {
    const { doc, listId } = track(
      setupAndRender([{ image: { url: 'cat.png' } }]),
    )
    await flushTimers()

    await act(async () => {
      const props = getStoredProps(doc, listId)
      props.blocks[0] = { product: { productId: 'P1' } }
    })
    await flushTimers()

    const node = doc.getNode(listId)
    const stored = node?.props as unknown as StoredProps
    const block = stored.blocks[0] as Record<string, unknown>
    expect('image' in block).toBe(false)
    expect('product' in block).toBe(true)
  })

  it('refetches with the new input when switching back to a previously-active variant', async () => {
    const { doc, listId } = track(
      setupAndRender([{ image: { url: 'cat.png' } }]),
    )
    await flushTimers()

    await act(async () => {
      const props = getStoredProps(doc, listId)
      props.blocks[0] = { product: { productId: 'P1' } }
    })
    await flushTimers()

    await act(async () => {
      const props = getStoredProps(doc, listId)
      props.blocks[0] = { image: { url: 'dog.png' } }
    })
    await flushTimers()

    expect(screen.getByTestId('block-0').dataset['variant']).toBe('image')
    expect(screen.getByTestId('block-0-image-alt').textContent).toBe(
      'alt for dog.png',
    )
    expect(screen.queryByTestId('block-0-product-status')).toBeNull()
  })
})
