import { createPageDocument } from '@rblocks/core/cms'
import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { heroRegistry } from '#edit/__fixtures__/registry.js'

import {
  type EditorSnapshotInput,
  editorSnapshotOf,
} from './editor-snapshot.js'

const idleSync = {
  activeDocumentId: null,
  activeVariantId: null,
  lifecycle: 'idle' as const,
  connectionStatus: null,
  syncStatus: null,
  online: true,
}

const noSelection = {
  selectedNodeId: null,
  selectedParentNodeId: null,
  selectedIsSymbol: false,
}

function openDocument(): EditorSnapshotInput {
  const doc = createPageDocument({
    ydoc: new Y.Doc(),
    registry: heroRegistry,
    documentId: 'doc-1',
  })
  doc.setName('Landing')
  return {
    target: { treeRowId: 'row-1', kind: 'document' },
    preview: false,
    sync: {
      ...idleSync,
      activeDocumentId: 'doc-1',
      activeVariantId: 'variant-1',
      lifecycle: 'ready',
      connectionStatus: 'connected',
      syncStatus: 'synced',
    },
    nav: { currentDoc: doc, stack: [{ doc }] },
    selection: noSelection,
  }
}

describe('editorSnapshotOf', () => {
  it('reports an empty workspace', () => {
    expect(
      editorSnapshotOf({
        target: null,
        preview: false,
        sync: idleSync,
        nav: null,
        selection: noSelection,
      }),
    ).toEqual({ route: null, document: null, symbolStack: [], selection: null })
  })

  it('names the route in the tree vocabulary the server tools take', () => {
    const snapshot = editorSnapshotOf({ ...openDocument(), preview: true })
    expect(snapshot.route).toEqual({
      kind: 'page',
      rowId: 'row-1',
      preview: true,
    })
    expect(snapshot.document).toMatchObject({
      documentId: 'doc-1',
      variantId: 'variant-1',
      name: 'Landing',
      lifecycle: 'ready',
    })
  })

  it('resolves the selected node against the shown document', () => {
    const input = openDocument()
    const doc = input.nav!.currentDoc
    const nodeId = doc.addNode('root', 'hero', { title: 'Hi' })
    doc.setNodeName(nodeId, 'Intro')
    expect(
      editorSnapshotOf({
        ...input,
        selection: {
          selectedNodeId: nodeId,
          selectedParentNodeId: 'root',
          selectedIsSymbol: false,
        },
      }).selection,
    ).toEqual({
      nodeId,
      type: 'hero',
      name: 'Intro',
      parentNodeId: 'root',
      isSymbol: false,
    })
  })

  it('drops a selection the shown document does not hold', () => {
    const snapshot = editorSnapshotOf({
      ...openDocument(),
      selection: { ...noSelection, selectedNodeId: 'gone' },
    })
    expect(snapshot.selection).toBeNull()
  })

  it('lists the drilled-into symbols', () => {
    const input = openDocument()
    const root = input.nav!.currentDoc
    const symbol = createPageDocument({
      ydoc: new Y.Doc(),
      registry: heroRegistry,
      documentId: 'symbol-1',
    })
    const snapshot = editorSnapshotOf({
      ...input,
      nav: {
        currentDoc: symbol,
        stack: [{ doc: root }, { doc: symbol, symbolId: 'symbol-1' }],
      },
    })
    expect(snapshot.symbolStack).toEqual(['symbol-1'])
    expect(snapshot.document?.name).toBe('Landing')
  })
})
