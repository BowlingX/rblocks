import { useLayoutEffect } from 'react'

import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { defineComponent, field } from '#schema'

import { createPageDocument } from '../document.js'
import { useChildren, useNode } from './hooks.js'

const textSchema = defineComponent({
  type: 'text',
  props: field.object({
    content: field.string(),
  }),
  defaultValues: () => ({ content: '' }),
})

const registry = { text: textSchema }

function createDoc(ydoc = new Y.Doc()) {
  return createPageDocument({ ydoc, registry })
}

function contentUpdate() {
  const source = createDoc()
  const nodeId = source.addNode('root', 'text', { content: 'late' })
  return { update: Y.encodeStateAsUpdate(source.ydoc), nodeId }
}

function ApplyAfterRender({
  ydoc,
  update,
}: {
  ydoc: Y.Doc
  update: Uint8Array
}) {
  useLayoutEffect(() => {
    Y.applyUpdate(ydoc, update)
  }, [ydoc, update])
  return null
}

function ChildrenProbe({ doc }: { doc: ReturnType<typeof createDoc> }) {
  const children = useChildren(doc, 'root')
  return <output data-testid="children">{children.length}</output>
}

function NodeProbe({
  doc,
  nodeId,
}: {
  doc: ReturnType<typeof createDoc>
  nodeId: string
}) {
  const node = useNode(doc, nodeId)
  return <output data-testid="node">{node ? node.type : 'none'}</output>
}

afterEach(() => {
  cleanup()
})

describe('renderer hooks under sync racing the subscription', () => {
  it('useChildren picks up content applied between first render and the store subscription', () => {
    const { update } = contentUpdate()
    const ydoc = new Y.Doc()
    const doc = createDoc(ydoc)

    render(
      <>
        <ChildrenProbe doc={doc} />
        <ApplyAfterRender ydoc={ydoc} update={update} />
      </>,
    )

    expect(screen.getByTestId('children').textContent).toBe('1')
  })

  it('useNode picks up a node applied between first render and the store subscription', () => {
    const { update, nodeId } = contentUpdate()
    const ydoc = new Y.Doc()
    const doc = createDoc(ydoc)

    render(
      <>
        <NodeProbe doc={doc} nodeId={nodeId} />
        <ApplyAfterRender ydoc={ydoc} update={update} />
      </>,
    )

    expect(screen.getByTestId('node').textContent).toBe('text')
  })

  it('keeps rendering updates observed after the subscription is live', () => {
    const { update } = contentUpdate()
    const ydoc = new Y.Doc()
    const doc = createDoc(ydoc)

    render(<ChildrenProbe doc={doc} />)
    expect(screen.getByTestId('children').textContent).toBe('0')

    act(() => {
      Y.applyUpdate(ydoc, update)
    })
    expect(screen.getByTestId('children').textContent).toBe('1')
  })
})
