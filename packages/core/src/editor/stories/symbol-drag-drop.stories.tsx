'use client'

import { useCallback, useMemo } from 'react'

import { createEvent, expect, fireEvent, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import { createPageDocument } from '#cms'
import { Editor } from '#editor'
import {
  acceptSymbolMoveDrag,
  DRAG_TYPE_SYMBOL_MOVE,
  DRAG_TYPE_SYMBOL_REF,
} from '#ui/dnd-constants'
import { Tree } from '#ui/tree'
import {
  createStaticDataSource,
  type StaticDataSourceNode,
} from '#ui/tree/adapters'

import {
  EditorStoreProvider,
  getActiveEditorStore,
  useEditorStore,
} from '../editor-store-context.js'
import {
  awaitCanvasReady,
  getCanvasBackgroundPoint,
  getCanvasDropPoint,
  simulateDrag,
  waitForAppendedChild,
} from './dnd-test-utils.js'
import { storyComponentRegistry, storyRegistry } from './dnd.story-fixtures.js'

const SYMBOL_NAME = 'Hero Symbol'
const SOURCE_SYMBOL_ID = 'source-symbol-id'

function createDocWithSymbol() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: storyRegistry })
  const banner = doc.addNode('root', 'banner', { text: 'Anchor' })
  doc.setNodeName(banner, 'Anchor')
  const section = doc.addNode('root', 'section', { title: 'Section' })
  doc.setNodeName(section, 'Section')
  const source = doc.addNode('root', 'banner', { text: 'Reusable' })
  doc.createSymbolFromNode(source)
  return doc
}

function SymbolSourceTree({
  symbolId,
  name,
}: {
  symbolId: string
  name: string
}) {
  const setDraggedSymbol = useEditorStore((s) => s.setDraggedSymbol)
  const dataSource = useMemo(
    () =>
      createStaticDataSource([
        {
          id: 'symbol-row',
          label: name,
          nodeType: 'symbol',
          documentId: symbolId,
        },
      ]),
    [symbolId, name],
  )

  const getNodeDragData = useCallback(
    (node: StaticDataSourceNode) => ({
      [DRAG_TYPE_SYMBOL_REF]: node.data['documentId'] as string,
    }),
    [],
  )

  const handleDragStartNode = useCallback(
    (id: string) => {
      const node = dataSource.getNode(id)
      if (node) {
        setDraggedSymbol({
          symbolId: node.data['documentId'] as string,
          name: node.data['label'] as string,
        })
      }
    },
    [dataSource, setDraggedSymbol],
  )

  const handleDragEnd = useCallback(
    () => setDraggedSymbol(null),
    [setDraggedSymbol],
  )

  return (
    <div style={{ width: 240, borderRight: '1px solid #e5e7eb' }}>
      <Tree
        dataSource={dataSource}
        getNodeLabel={(node) => node.label}
        enableDragDrop
        dragMoveType={DRAG_TYPE_SYMBOL_MOVE}
        acceptDrag={acceptSymbolMoveDrag}
        getNodeDragData={getNodeDragData}
        onDragStartNode={handleDragStartNode}
        onDragEnd={handleDragEnd}
      />
    </div>
  )
}

function SymbolDndHarness({
  doc,
}: {
  doc: ReturnType<typeof createDocWithSymbol>
}) {
  const symbolId = doc.getSymbolIds()[0]!
  return (
    <EditorStoreProvider>
      <div style={{ display: 'flex', height: '100vh' }}>
        <SymbolSourceTree symbolId={symbolId} name={SYMBOL_NAME} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <Editor registry={storyComponentRegistry} doc={doc} />
        </div>
      </div>
    </EditorStoreProvider>
  )
}

const meta = preview.meta({
  title: 'Editor/Symbol Drag and Drop',
  parameters: { layout: 'fullscreen' },
  render: ({ doc }) => <SymbolDndHarness doc={doc} />,
})

function createWritableDataTransfer() {
  const store = new Map<string, string>()
  return {
    effectAllowed: 'uninitialized',
    dropEffect: 'none',
    types: [] as string[],
    setData(type: string, value: string) {
      store.set(type, value)
      if (!this.types.includes(type)) this.types.push(type)
    },
    getData(type: string) {
      return store.get(type) ?? ''
    },
    setDragImage() {},
  }
}

/**
 * A symbol-library row must start its drag with a copy-capable `effectAllowed`.
 */
export const SymbolDragSetsCopyTransfer = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: { doc: createDocWithSymbol() },
  render: () => (
    <SymbolSourceTree symbolId={SOURCE_SYMBOL_ID} name={SYMBOL_NAME} />
  ),
  play: async ({ canvasElement }) => {
    const row = await within(canvasElement).findByRole('treeitem', {
      name: new RegExp(SYMBOL_NAME, 'u'),
    })

    const dataTransfer = createWritableDataTransfer()
    const event = createEvent.dragStart(row, {
      bubbles: true,
      cancelable: true,
    })
    Object.defineProperty(event, 'dataTransfer', {
      value: dataTransfer,
      configurable: true,
    })
    await fireEvent(row, event)

    await expect(dataTransfer.effectAllowed).toBe('copyMove')
    await expect(dataTransfer.getData(DRAG_TYPE_SYMBOL_REF)).toBe(
      SOURCE_SYMBOL_ID,
    )

    getActiveEditorStore().getState().setDraggedSymbol(null)
  },
})

/**
 * End-to-end: dragging the real library row onto the canvas creates a
 * `$symbol-ref` placeholder named after the symbol.
 */
export const DropSymbolOntoCanvas = meta.story({
  args: { doc: createDocWithSymbol() },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    const bannerId = doc.getChildren('root')[0]!
    const symbolId = doc.getSymbolIds()[0]!

    const row = await within(canvasElement).findByRole('treeitem', {
      name: new RegExp(SYMBOL_NAME, 'u'),
    })
    const { iframe, canvasContent } = await awaitCanvasReady(
      canvasElement,
      bannerId,
    )

    const dropPoint = getCanvasDropPoint(
      canvasContent,
      iframe,
      bannerId,
      'before',
    )!

    try {
      await simulateDrag({ source: row, dropTarget: iframe, dropPoint })
    } finally {
      getActiveEditorStore().getState().setDraggedSymbol(null)
    }

    await waitFor(() => {
      const newRef = doc.getChildren('root')[0]!
      expect(doc.isSymbolRef(newRef)).toBe(true)
      expect(doc.getSymbolRefId(newRef)).toBe(symbolId)
      expect(doc.getNodeName(newRef)).toBe(SYMBOL_NAME)
    })
  },
})

/**
 * A symbol dropped into a slot whose `allowedTypes` excludes `$symbol-ref`
 * escalates to the slot owner's siblings: the ref lands next to the section
 * and the slot stays empty.
 */
export const DropRejectedInSlotEscalatesToSibling = meta.story({
  args: { doc: createDocWithSymbol() },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    const childrenBefore = doc.getChildren('root')
    const sectionId = childrenBefore[1]!
    const slotId = `${sectionId}:content`
    const symbolId = doc.getSymbolIds()[0]!

    const row = await within(canvasElement).findByRole('treeitem', {
      name: new RegExp(SYMBOL_NAME, 'u'),
    })
    const { iframe, canvasContent } = await awaitCanvasReady(
      canvasElement,
      sectionId,
    )
    await expect(doc.getChildren(slotId)).toEqual([])

    const dropPoint = getCanvasDropPoint(
      canvasContent,
      iframe,
      sectionId,
      'inside-after',
    )!

    try {
      await simulateDrag({ source: row, dropTarget: iframe, dropPoint })
    } finally {
      getActiveEditorStore().getState().setDraggedSymbol(null)
    }

    await waitFor(() => {
      const children = doc.getChildren('root')
      expect(children.length).toBe(childrenBefore.length + 1)
      expect(children[1]).toBe(sectionId)
      const newRef = children[2]!
      expect(doc.isSymbolRef(newRef)).toBe(true)
      expect(doc.getSymbolRefId(newRef)).toBe(symbolId)
    })
    expect(doc.getChildren(slotId)).toEqual([])
  },
})

/**
 * A symbol dropped on the canvas background appends after the last root child.
 */
export const DropSymbolOntoCanvasBackgroundAppendsLast = meta.story({
  args: { doc: createDocWithSymbol() },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    const childrenBefore = doc.getChildren('root')
    const symbolId = doc.getSymbolIds()[0]!

    const row = await within(canvasElement).findByRole('treeitem', {
      name: new RegExp(SYMBOL_NAME, 'u'),
    })
    const { iframe } = await awaitCanvasReady(canvasElement, childrenBefore[0]!)
    const wrapper = within(canvasElement).getByRole('application')

    const dropPoint = getCanvasBackgroundPoint(iframe)

    try {
      await simulateDrag({ source: row, dropTarget: wrapper, dropPoint })
    } finally {
      getActiveEditorStore().getState().setDraggedSymbol(null)
    }

    const appendedId = await waitForAppendedChild(doc, childrenBefore)
    expect(doc.isSymbolRef(appendedId)).toBe(true)
    expect(doc.getSymbolRefId(appendedId)).toBe(symbolId)
    expect(doc.getNodeName(appendedId)).toBe(SYMBOL_NAME)
  },
})
