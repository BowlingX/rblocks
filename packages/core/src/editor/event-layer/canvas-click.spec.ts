import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { PageDocument, SchemaRegistry } from '#cms'
import type { DocumentNavigationContextValue } from '#editor/document-navigation.jsx'
import type { RichTextEditingStore } from '#editor/richtext/richtext-store.js'
import type { EditorStore } from '#editor/store.js'

import { getSelectionInfo } from '#editor/selection.js'
import { getElementAtPoint } from '#editor/utils.js'

import { editAtPoint, selectAtPoint } from './canvas-click.js'
import { resolveRichTextEditTarget } from './richtext-detection.js'

vi.mock('#editor/utils.js', () => ({ getElementAtPoint: vi.fn() }))
vi.mock('#editor/selection.js', () => ({ getSelectionInfo: vi.fn() }))
vi.mock('./richtext-detection.js', () => ({
  resolveRichTextEditTarget: vi.fn(),
}))

const hitAt = vi.mocked(getElementAtPoint)
const click = new MouseEvent('click', { clientX: 10, clientY: 20 })
const doc = { ydoc: { guid: 'doc' } } as PageDocument<SchemaRegistry>

function stateOf(overrides: Partial<EditorStore> = {}) {
  return {
    canvasElement: null,
    isDragging: false,
    isCanvasTransforming: false,
    transformedElementRef: document.createElement('div'),
    selectedNodeId: null,
    selectedIframeId: null,
    setSelected: vi.fn(),
    setHovered: vi.fn(),
    ...overrides,
  } as unknown as EditorStore
}

function hit(overrides: object = {}) {
  hitAt.mockReturnValue({
    nodeId: 'node',
    iframeId: 'frame',
    ...overrides,
  } as ReturnType<typeof getElementAtPoint>)
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('selectAtPoint', () => {
  it('selects the node under the click', () => {
    const state = stateOf()
    const info = { nodeId: 'node' }
    hit()
    vi.mocked(getSelectionInfo).mockReturnValue(info as never)
    selectAtPoint(state, click, 'doc')
    expect(getSelectionInfo).toHaveBeenCalledWith(state, 'frame', 'node')
    expect(state.setSelected).toHaveBeenCalledWith(info)
  })

  it('clears the selection on a second click in the same frame', () => {
    const state = stateOf({ selectedNodeId: 'node', selectedIframeId: 'frame' })
    hit()
    selectAtPoint(state, click)
    expect(state.setSelected).toHaveBeenCalledWith(null)
    expect(getSelectionInfo).not.toHaveBeenCalled()
  })

  it('ignores clicks while dragging or transforming the canvas', () => {
    for (const state of [
      stateOf({ isDragging: true }),
      stateOf({ isCanvasTransforming: true }),
    ]) {
      selectAtPoint(state, click)
      expect(state.setSelected).not.toHaveBeenCalled()
    }
    expect(hitAt).not.toHaveBeenCalled()
  })
})

describe('editAtPoint', () => {
  const richTextOf = (isEditing = false) =>
    ({ isEditing, startEditing: vi.fn() }) as unknown as RichTextEditingStore
  const navigation = {
    pushSymbol: vi.fn(),
  } as unknown as DocumentNavigationContextValue

  it('opens the symbol of a double-clicked symbol instance', () => {
    const state = stateOf()
    hit({ isSymbol: true, symbolRefId: 'symbol' })
    editAtPoint(state, richTextOf(), doc, navigation, click)
    expect(navigation.pushSymbol).toHaveBeenCalledWith('symbol')
    expect(state.setSelected).toHaveBeenCalledWith(null)
    expect(state.setHovered).toHaveBeenCalledWith(null)
  })

  it('starts editing the rich text under the pointer', () => {
    const state = stateOf()
    const richText = richTextOf()
    const target = { nodeId: 'node', prop: 'text' }
    hit({ hit: 'element' })
    vi.mocked(resolveRichTextEditTarget).mockReturnValue(target as never)
    editAtPoint(state, richText, doc, navigation, click)
    expect(resolveRichTextEditTarget).toHaveBeenCalledWith(doc, 'element')
    expect(richText.startEditing).toHaveBeenCalledWith(target)
    expect(state.setSelected).toHaveBeenCalledWith(null)
  })

  it('does nothing without rich text, without a document or while editing', () => {
    const state = stateOf()
    const richText = richTextOf()
    hit()
    editAtPoint(state, richText, doc, navigation, click)
    editAtPoint(state, richText, null, navigation, click)
    editAtPoint(state, richTextOf(true), doc, navigation, click)
    expect(richText.startEditing).not.toHaveBeenCalled()
    expect(state.setSelected).not.toHaveBeenCalled()
  })
})
