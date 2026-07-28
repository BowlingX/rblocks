import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { PageDocument, SchemaRegistry } from '#cms'

import type { DropTarget } from '../store.js'

import { type DropPayload, applyDrop } from './apply-drop.js'

const rect = { top: 10, left: 20, width: 100, height: 50 }

const doc = {
  addNode: vi.fn(),
  addNodeRelativeTo: vi.fn(),
  addSymbolRef: vi.fn(),
  addSymbolRefRelativeTo: vi.fn(),
  moveNodeRelativeTo: vi.fn(),
}

function target(overrides: Partial<DropTarget> = {}): DropTarget {
  return {
    iframeId: 'if-1',
    nodeId: 'node-1',
    position: 'before',
    direction: 'vertical',
    rect,
    ...overrides,
  }
}

function payload(overrides: Partial<DropPayload> = {}): DropPayload {
  return {
    componentType: '',
    symbolRefId: '',
    symbolName: undefined,
    draggedNodeId: null,
    ...overrides,
  }
}

function run(t: DropTarget, p: DropPayload) {
  applyDrop(doc as unknown as PageDocument<SchemaRegistry>, t, p)
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('create drops', () => {
  it('appends to the root placeholder', () => {
    run(target({ nodeId: 'root' }), payload({ componentType: 'hero' }))

    expect(doc.addNode).toHaveBeenCalledWith('root', 'hero')
    expect(doc.addNodeRelativeTo).not.toHaveBeenCalled()
  })

  it('inserts relative to the target node', () => {
    run(
      target({ position: 'after', slotName: 'content' }),
      payload({ componentType: 'hero' }),
    )

    expect(doc.addNodeRelativeTo).toHaveBeenCalledWith(
      'node-1',
      'after',
      'hero',
      undefined,
      'content',
    )
  })

  it('passes undefined rather than null for an absent slot', () => {
    run(target({ slotName: null }), payload({ componentType: 'hero' }))

    expect(doc.addNodeRelativeTo).toHaveBeenCalledWith(
      'node-1',
      'before',
      'hero',
      undefined,
      undefined,
    )
  })
})

describe('symbol drops', () => {
  it('appends a symbol ref to the root placeholder', () => {
    run(
      target({ nodeId: 'root' }),
      payload({ symbolRefId: 'sym-1', symbolName: 'Header' }),
    )

    expect(doc.addSymbolRef).toHaveBeenCalledWith('root', 'sym-1', 'Header')
  })

  it('inserts a symbol ref relative to the target node', () => {
    run(
      target({ position: 'inside', slotName: 'content' }),
      payload({ symbolRefId: 'sym-1', symbolName: 'Header' }),
    )

    expect(doc.addSymbolRefRelativeTo).toHaveBeenCalledWith(
      'node-1',
      'inside',
      'sym-1',
      'Header',
      'content',
    )
  })
})

describe('move drops', () => {
  it('moves the dragged node relative to the target', () => {
    run(
      target({ position: 'after', slotName: 'content' }),
      payload({ draggedNodeId: 'dragged' }),
    )

    expect(doc.moveNodeRelativeTo).toHaveBeenCalledWith(
      'dragged',
      'node-1',
      'after',
      'content',
    )
  })

  it('does nothing when the payload carries no source', () => {
    run(target(), payload())

    expect(doc.addNode).not.toHaveBeenCalled()
    expect(doc.addSymbolRef).not.toHaveBeenCalled()
    expect(doc.moveNodeRelativeTo).not.toHaveBeenCalled()
  })
})

describe('payload precedence', () => {
  it('prefers a create over a concurrent move id', () => {
    run(target(), payload({ componentType: 'hero', draggedNodeId: 'dragged' }))

    expect(doc.addNodeRelativeTo).toHaveBeenCalled()
    expect(doc.moveNodeRelativeTo).not.toHaveBeenCalled()
  })

  it('prefers a symbol ref over a concurrent move id', () => {
    run(target(), payload({ symbolRefId: 'sym-1', draggedNodeId: 'dragged' }))

    expect(doc.addSymbolRefRelativeTo).toHaveBeenCalled()
    expect(doc.moveNodeRelativeTo).not.toHaveBeenCalled()
  })
})
