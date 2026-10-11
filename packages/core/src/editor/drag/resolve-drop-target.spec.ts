import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { PageDocument, SchemaRegistry } from '#cms'

import { NODE_TYPE_SYMBOL_REF } from '#cms'

import { EMPTY_ROOT_DROP_SELECTOR } from '../empty-canvas-placeholder.constants.js'
import {
  getDropInfo,
  getElementAtPoint,
  getIframeElementScreenRect,
  getNearestIframeEntry,
} from '../utils.js'
import {
  type DropResolutionContext,
  resolveDropTarget,
} from './resolve-drop-target.js'

vi.mock('../utils.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../utils.js')>()),
  getDropInfo: vi.fn(),
  getElementAtPoint: vi.fn(),
  getIframeElementScreenRect: vi.fn(),
  getNearestIframeEntry: vi.fn(),
}))

const elementAtPoint = vi.mocked(getElementAtPoint)
const nearestIframe = vi.mocked(getNearestIframeEntry)
const iframeElementRect = vi.mocked(getIframeElementScreenRect)
const dropInfo = vi.mocked(getDropInfo)

const rect = { top: 10, left: 20, width: 100, height: 50 }

interface DocStub {
  documentId?: string
  getNodeType?: () => string | null
  canDropType?: (...args: unknown[]) => boolean
  getChildren?: () => string[]
  registry?: Record<string, { slots?: Record<string, object> }>
}

function makeDoc(stub: DocStub = {}) {
  return {
    documentId: stub.documentId ?? 'doc-1',
    ydoc: { guid: stub.documentId ?? 'doc-1' },
    getNodeType: stub.getNodeType ?? (() => 'hero'),
    canDropType: stub.canDropType ?? (() => true),
    getChildren: stub.getChildren ?? (() => []),
    registry: stub.registry ?? {},
  } as unknown as PageDocument<SchemaRegistry>
}

function makeNodeElement(nodeId: string) {
  const element = document.createElement('div')
  element.dataset['nodeId'] = nodeId
  return element
}

const fakeIframe = {
  getBoundingClientRect: () => ({ top: 0, left: 0, width: 0, height: 0 }),
} as unknown as HTMLIFrameElement

function makeHit(overrides: Record<string, unknown> = {}, rawTarget?: Element) {
  const element =
    (overrides['element'] as HTMLElement | undefined) ??
    makeNodeElement('node-1')
  return {
    iframeId: 'if-1',
    element,
    nodeId: 'node-1',
    docId: null,
    symbolRefId: null,
    rect,
    isSymbol: false,
    hit: {
      iframeId: 'if-1',
      iframe: fakeIframe,
      iframeRect: new DOMRect(),
      iframeX: 0,
      iframeY: 0,
      scale: 1,
      target: rawTarget ?? element,
    },
    ...overrides,
  } as unknown as ReturnType<typeof getElementAtPoint>
}

function makeSlottedChain() {
  const owner = makeNodeElement('owner-1')
  const slot = document.createElement('div')
  slot.dataset['slot'] = 'content'
  const child = makeNodeElement('node-1')
  const raw = document.createElement('span')
  owner.append(slot)
  slot.append(child)
  child.append(raw)
  return { owner, slot, child, raw }
}

function makeContext(
  overrides: Partial<DropResolutionContext> = {},
): DropResolutionContext {
  return {
    source: 'create',
    transformedElementRef: { current: document.createElement('div') },
    iframes: new Map(),
    clientX: 50,
    clientY: 60,
    doc: makeDoc(),
    draggedNodeId: null,
    draggedIframeId: null,
    draggedComponentType: 'hero',
    draggedSymbol: null,
    getDraggedElement: () => null,
    ...overrides,
  }
}

beforeEach(() => {
  nearestIframe.mockReturnValue(null)
  elementAtPoint.mockReturnValue(makeHit())
  dropInfo.mockReturnValue({ position: 'before', direction: 'vertical' })
})

describe('source guards', () => {
  it('rejects when the canvas has no transformed element', () => {
    const target = resolveDropTarget(
      makeContext({ transformedElementRef: null }),
    )

    expect(target).toBeNull()
    expect(elementAtPoint).not.toHaveBeenCalled()
  })

  it('rejects dropping a symbol into the document it represents', () => {
    const target = resolveDropTarget(
      makeContext({
        source: 'symbolCreate',
        doc: makeDoc({ documentId: 'sym-1' }),
        draggedSymbol: { symbolId: 'sym-1', name: 'Header' },
      }),
    )

    expect(target).toBeNull()
    expect(elementAtPoint).not.toHaveBeenCalled()
    expect(nearestIframe).not.toHaveBeenCalled()
  })

  it('allows dropping a symbol into a different document', () => {
    const target = resolveDropTarget(
      makeContext({
        source: 'symbolCreate',
        doc: makeDoc({ documentId: 'doc-1' }),
        draggedSymbol: { symbolId: 'sym-1', name: 'Header' },
      }),
    )

    expect(target).not.toBeNull()
  })

  it('rejects an internal drag that has no source iframe', () => {
    const target = resolveDropTarget(
      makeContext({ source: 'internal', draggedIframeId: null }),
    )

    expect(target).toBeNull()
    expect(elementAtPoint).not.toHaveBeenCalled()
  })
})

describe('root fallback', () => {
  const iframe = {} as HTMLIFrameElement

  beforeEach(() => {
    elementAtPoint.mockReturnValue(null)
    nearestIframe.mockReturnValue({ iframeId: 'if-2', iframe })
    iframeElementRect.mockReturnValue({
      element: document.createElement('div'),
      rect,
    })
  })

  it('targets the root placeholder of the nearest frame when the document is empty', () => {
    expect(resolveDropTarget(makeContext())).toEqual({
      iframeId: 'if-2',
      nodeId: 'root',
      position: 'inside',
      direction: 'vertical',
      rect,
      slotName: null,
    })
    expect(iframeElementRect).toHaveBeenCalledWith(
      expect.anything(),
      iframe,
      EMPTY_ROOT_DROP_SELECTOR,
    )
  })

  it('targets after the last root child when the document is not empty', () => {
    const canDropType = vi.fn(() => true)

    expect(
      resolveDropTarget(
        makeContext({
          doc: makeDoc({ canDropType, getChildren: () => ['a', 'b'] }),
        }),
      ),
    ).toEqual({
      iframeId: 'if-2',
      nodeId: 'b',
      position: 'after',
      direction: 'vertical',
      rect,
    })
    expect(canDropType).toHaveBeenCalledWith('hero', 'b', 'after')
    expect(iframeElementRect).toHaveBeenCalledWith(
      expect.anything(),
      iframe,
      '[data-node-id="b"]',
    )
  })

  it('falls back to appending when the hovered node rejects the type', () => {
    elementAtPoint.mockReturnValue(makeHit())

    const target = resolveDropTarget(
      makeContext({
        doc: makeDoc({
          canDropType: (...args) => args[2] === 'after',
          getChildren: () => ['a', 'b'],
        }),
      }),
    )

    expect(target).toMatchObject({ nodeId: 'b', position: 'after' })
  })

  it('rejects when the type is not allowed after the last child', () => {
    const target = resolveDropTarget(
      makeContext({
        doc: makeDoc({
          canDropType: () => false,
          getChildren: () => ['a', 'b'],
        }),
      }),
    )

    expect(target).toBeNull()
    expect(nearestIframe).not.toHaveBeenCalled()
  })

  it('rejects when the type is not allowed inside the root', () => {
    const canDropType = vi.fn(() => false)
    const target = resolveDropTarget(
      makeContext({ doc: makeDoc({ canDropType }) }),
    )

    expect(target).toBeNull()
    expect(canDropType).toHaveBeenCalledWith('hero', 'root', 'inside')
    expect(nearestIframe).not.toHaveBeenCalled()
  })

  it('rejects when the target element is not rendered in the nearest frame', () => {
    iframeElementRect.mockReturnValue(null)

    expect(resolveDropTarget(makeContext())).toBeNull()
  })

  it('rejects when no iframe is registered', () => {
    nearestIframe.mockReturnValue(null)

    expect(resolveDropTarget(makeContext())).toBeNull()
    expect(iframeElementRect).not.toHaveBeenCalled()
  })

  it.each(['internal', 'externalMove'] as const)(
    'does not apply to %s drags',
    (source) => {
      const target = resolveDropTarget(
        makeContext({
          source,
          draggedIframeId: 'if-1',
          draggedNodeId: 'dragged',
        }),
      )

      expect(target).toBeNull()
      expect(nearestIframe).not.toHaveBeenCalled()
    },
  )
})

describe('target guards', () => {
  it('rejects when the pointer hits no node', () => {
    elementAtPoint.mockReturnValue(null)

    expect(resolveDropTarget(makeContext())).toBeNull()
  })

  it('rejects an internal drag hovering its own node', () => {
    const target = resolveDropTarget(
      makeContext({
        source: 'internal',
        draggedIframeId: 'if-1',
        draggedNodeId: 'node-1',
      }),
    )

    expect(target).toBeNull()
  })

  it('rejects an internal drag hovering its own descendant', () => {
    const dragged = document.createElement('div')
    const descendant = document.createElement('div')
    dragged.append(descendant)
    elementAtPoint.mockReturnValue(makeHit({ element: descendant }))

    const target = resolveDropTarget(
      makeContext({
        source: 'internal',
        draggedIframeId: 'if-1',
        draggedNodeId: 'dragged',
        getDraggedElement: () => dragged,
      }),
    )

    expect(target).toBeNull()
  })

  it('allows an internal drag hovering an unrelated node', () => {
    elementAtPoint.mockReturnValue(makeHit())

    const target = resolveDropTarget(
      makeContext({
        source: 'internal',
        draggedIframeId: 'if-1',
        draggedNodeId: 'dragged',
        getDraggedElement: () => document.createElement('div'),
      }),
    )

    expect(target).not.toBeNull()
  })

  it('rejects when the schema forbids the type at the target', () => {
    const target = resolveDropTarget(
      makeContext({ doc: makeDoc({ canDropType: () => false }) }),
    )

    expect(target).toBeNull()
  })
})

describe('slot resolution', () => {
  it('resolves an inside drop through the entered slot of the hovered node', () => {
    const owner = makeNodeElement('owner-1')
    const slot = document.createElement('div')
    slot.dataset['slot'] = 'content'
    const raw = document.createElement('span')
    owner.append(slot)
    slot.append(raw)

    const canDropType = vi.fn(() => true)
    dropInfo.mockReturnValue({ position: 'inside', direction: 'vertical' })
    elementAtPoint.mockReturnValue(
      makeHit({ element: owner, nodeId: 'owner-1' }, raw),
    )

    expect(
      resolveDropTarget(makeContext({ doc: makeDoc({ canDropType }) })),
    ).toMatchObject({
      nodeId: 'owner-1',
      position: 'inside',
      slotName: 'content',
    })
    expect(canDropType).toHaveBeenCalledWith(
      'hero',
      'owner-1',
      'inside',
      'content',
    )
  })

  it('does not attribute an outer slot to an inside drop on the hovered node', () => {
    const { child, raw } = makeSlottedChain()
    dropInfo.mockReturnValue({ position: 'inside', direction: 'vertical' })
    elementAtPoint.mockReturnValue(makeHit({ element: child }, raw))

    expect(resolveDropTarget(makeContext())).toMatchObject({
      nodeId: 'node-1',
      position: 'inside',
      slotName: undefined,
    })
  })

  it('keeps the hovered node for before and after drops', () => {
    const { child, raw } = makeSlottedChain()
    dropInfo.mockReturnValue({ position: 'after', direction: 'horizontal' })
    elementAtPoint.mockReturnValue(makeHit({ element: child }, raw))

    expect(resolveDropTarget(makeContext())).toMatchObject({
      nodeId: 'node-1',
      slotName: undefined,
    })
  })
})

describe('ancestor escalation', () => {
  it('escalates to the first ancestor that accepts the type', () => {
    const { owner, child, raw } = makeSlottedChain()
    const canDropType = vi.fn(
      (...args: unknown[]) => args[1] === 'owner-1' && args[2] !== 'inside',
    )
    elementAtPoint.mockReturnValue(makeHit({ element: child }, raw))

    expect(
      resolveDropTarget(makeContext({ doc: makeDoc({ canDropType }) })),
    ).toMatchObject({
      nodeId: 'owner-1',
      position: 'before',
      slotName: undefined,
    })
    expect(canDropType).toHaveBeenCalledWith('hero', 'node-1', 'before')
    expect(canDropType).toHaveBeenCalledWith(
      'hero',
      'owner-1',
      'inside',
      'content',
    )
    expect(dropInfo).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.anything(),
      owner,
      expect.anything(),
      false,
    )
  })

  it('returns null when escalation reaches the dragged node', () => {
    const { child, raw } = makeSlottedChain()
    const canDropType = vi.fn(
      (...args: unknown[]) => args[1] === 'owner-1' && args[2] !== 'inside',
    )
    elementAtPoint.mockReturnValue(makeHit({ element: child }, raw))

    const target = resolveDropTarget(
      makeContext({
        source: 'internal',
        draggedIframeId: 'if-1',
        draggedNodeId: 'owner-1',
        getDraggedElement: () => document.createElement('div'),
        doc: makeDoc({ canDropType }),
      }),
    )

    expect(target).toBeNull()
  })

  it('returns null for an internal drag when no ancestor accepts', () => {
    const { child, raw } = makeSlottedChain()
    elementAtPoint.mockReturnValue(makeHit({ element: child }, raw))

    const target = resolveDropTarget(
      makeContext({
        source: 'internal',
        draggedIframeId: 'if-1',
        draggedNodeId: 'dragged',
        getDraggedElement: () => document.createElement('div'),
        doc: makeDoc({ canDropType: () => false }),
      }),
    )

    expect(target).toBeNull()
    expect(nearestIframe).not.toHaveBeenCalled()
  })
})

describe('dragged type', () => {
  it('uses the component type for create drags', () => {
    const canDropType = vi.fn(() => true)
    resolveDropTarget(
      makeContext({
        doc: makeDoc({ canDropType }),
        draggedComponentType: 'hero',
      }),
    )

    expect(canDropType).toHaveBeenCalledWith('hero', 'node-1', 'before')
  })

  it('uses the symbol ref type for symbol drags', () => {
    const canDropType = vi.fn(() => true)
    resolveDropTarget(
      makeContext({
        source: 'symbolCreate',
        doc: makeDoc({ canDropType }),
        draggedSymbol: { symbolId: 'sym-1', name: 'Header' },
      }),
    )

    expect(canDropType).toHaveBeenCalledWith(
      NODE_TYPE_SYMBOL_REF,
      'node-1',
      'before',
    )
  })

  it('looks up the moved node type for internal drags', () => {
    const canDropType = vi.fn(() => true)
    resolveDropTarget(
      makeContext({
        source: 'internal',
        draggedIframeId: 'if-1',
        draggedNodeId: 'dragged',
        doc: makeDoc({ canDropType, getNodeType: () => 'section' }),
      }),
    )

    expect(canDropType).toHaveBeenCalledWith('section', 'node-1', 'before')
  })

  it('skips the schema check when no type can be determined', () => {
    const canDropType = vi.fn(() => false)
    const target = resolveDropTarget(
      makeContext({
        source: 'externalMove',
        draggedNodeId: null,
        doc: makeDoc({ canDropType }),
      }),
    )

    expect(canDropType).not.toHaveBeenCalled()
    expect(target).not.toBeNull()
  })

  it('offers inside drops on slotted node types when no type can be determined', () => {
    resolveDropTarget(
      makeContext({
        source: 'externalMove',
        draggedNodeId: null,
        doc: makeDoc({ registry: { hero: { slots: { content: {} } } } }),
      }),
    )

    expect(dropInfo).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.anything(),
      expect.anything(),
      expect.anything(),
      true,
    )
  })
})
