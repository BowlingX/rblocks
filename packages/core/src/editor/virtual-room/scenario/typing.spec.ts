import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { vi } from 'vitest'
import * as Y from 'yjs'

import { type SchemaRegistry, createPageDocument } from '#cms'
import { defineComponent, field } from '#schema'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'

import { typeIntoField } from './typing.js'

const quoteSchema = defineComponent({
  type: 'quote',
  displayLabel: 'Quote',
  props: field.object({
    content: field.richtext({ label: 'Content' }),
  }),
})

const registry = { quote: quoteSchema } satisfies SchemaRegistry

function createQuoteDoc(content?: ReturnType<typeof pm.doc>) {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry })
  const nodeId = doc.addNode('root', 'quote', content ? { content } : undefined)
  return { doc, nodeId }
}

function fragmentText(
  doc: ReturnType<typeof createQuoteDoc>['doc'],
  nodeId: string,
) {
  return doc.getRichTextFragment(nodeId, 'content')?.toString() ?? null
}

describe('typeIntoField', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('types character by character into an empty richtext field', async () => {
    const { doc, nodeId } = createQuoteDoc()
    const controller = new AbortController()

    const run = typeIntoField(
      { doc, signal: controller.signal, reducedMotion: false },
      nodeId,
      { type: 'type', node: nodeId, path: 'content', text: 'Hi!', cps: 10 },
    )

    await vi.advanceTimersByTimeAsync(100)
    expect(fragmentText(doc, nodeId)).toBe('<paragraph>Hi</paragraph>')

    await vi.advanceTimersByTimeAsync(300)
    await run
    expect(fragmentText(doc, nodeId)).toBe('<paragraph>Hi!</paragraph>')
  })

  it('seeds the block from the given ProseMirror JSON', async () => {
    const { doc, nodeId } = createQuoteDoc()
    const controller = new AbortController()

    const run = typeIntoField(
      { doc, signal: controller.signal, reducedMotion: false },
      nodeId,
      {
        type: 'type',
        node: nodeId,
        path: 'content',
        text: 'Title',
        cps: 1000,
        seed: pm.doc(pm.h(1, '')),
      },
    )

    await vi.advanceTimersByTimeAsync(50)
    await run
    expect(fragmentText(doc, nodeId)).toBe('<heading level="1">Title</heading>')
  })

  it('appends to existing content instead of replacing it', async () => {
    const { doc, nodeId } = createQuoteDoc(pm.doc(pm.p('Hello')))
    const controller = new AbortController()

    const run = typeIntoField(
      { doc, signal: controller.signal, reducedMotion: false },
      nodeId,
      { type: 'type', node: nodeId, path: 'content', text: '!', cps: 1000 },
    )

    await vi.advanceTimersByTimeAsync(10)
    await run
    expect(fragmentText(doc, nodeId)).toBe('<paragraph>Hello!</paragraph>')
  })

  it('stops silently when the node is deleted mid-run', async () => {
    const { doc, nodeId } = createQuoteDoc()
    const controller = new AbortController()

    const run = typeIntoField(
      { doc, signal: controller.signal, reducedMotion: false },
      nodeId,
      { type: 'type', node: nodeId, path: 'content', text: 'Hello', cps: 10 },
    )

    await vi.advanceTimersByTimeAsync(200)
    doc.deleteNode(nodeId)
    await vi.advanceTimersByTimeAsync(1000)

    await expect(run).resolves.toBeUndefined()
    expect(doc.getNode(nodeId)).toBeNull()
  })

  it('rejects on abort and stops typing', async () => {
    const { doc, nodeId } = createQuoteDoc()
    const controller = new AbortController()

    const run = typeIntoField(
      { doc, signal: controller.signal, reducedMotion: false },
      nodeId,
      { type: 'type', node: nodeId, path: 'content', text: 'Hello', cps: 10 },
    )

    await vi.advanceTimersByTimeAsync(100)
    controller.abort()

    await expect(run).rejects.toThrow(/abort/iu)
    expect(fragmentText(doc, nodeId)).toBe('<paragraph>He</paragraph>')
  })

  it('inserts the whole text at once with reduced motion', async () => {
    const { doc, nodeId } = createQuoteDoc()
    const controller = new AbortController()

    await typeIntoField(
      { doc, signal: controller.signal, reducedMotion: true },
      nodeId,
      { type: 'type', node: nodeId, path: 'content', text: 'All at once' },
    )

    expect(fragmentText(doc, nodeId)).toBe('<paragraph>All at once</paragraph>')
  })
})
