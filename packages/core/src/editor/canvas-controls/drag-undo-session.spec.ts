import { describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'

import { beginDragUndoSession } from './drag-undo-session.js'

function setup() {
  const ydoc = new Y.Doc()
  const map = ydoc.getMap('values')
  const undoManager = new Y.UndoManager([map], {
    captureTimeout: 500,
    trackedOrigins: new Set([null]),
  })
  return { ydoc, map, undoManager }
}

describe('beginDragUndoSession', () => {
  it('merges all writes of a session into one undo step', () => {
    const { map, undoManager } = setup()
    map.set('padding', 8)
    undoManager.stopCapturing()
    const session = beginDragUndoSession(undoManager)
    map.set('padding', 20)
    map.set('padding', 40)
    session.end()
    expect(undoManager.captureTimeout).toBe(500)
    undoManager.undo()
    expect(map.get('padding')).toBe(8)
  })

  it('cancel reverts the drag writes and leaves no redo entry', () => {
    const { map, undoManager } = setup()
    map.set('padding', 8)
    undoManager.stopCapturing()
    const session = beginDragUndoSession(undoManager)
    map.set('padding', 20)
    map.set('padding', 40)
    session.cancel()
    expect(map.get('padding')).toBe(8)
    expect(undoManager.redoStack).toHaveLength(0)
    expect(undoManager.captureTimeout).toBe(500)
  })

  it('keeps earlier edits undoable after a cancel', () => {
    const { map, undoManager } = setup()
    map.set('padding', 8)
    undoManager.stopCapturing()
    map.set('padding', 16)
    undoManager.stopCapturing()
    const session = beginDragUndoSession(undoManager)
    map.set('padding', 40)
    session.cancel()
    map.set('other', 1)
    undoManager.undo()
    expect(map.get('other')).toBeUndefined()
    expect(map.get('padding')).toBe(16)
    undoManager.undo()
    expect(map.get('padding')).toBe(8)
  })

  it('emits stack events on cancel so canUndo listeners stay in sync', () => {
    const { map, undoManager } = setup()
    map.set('padding', 8)
    undoManager.stopCapturing()
    const update = vi.fn()
    undoManager.on('stack-item-popped', update)
    undoManager.on('stack-cleared', update)
    const session = beginDragUndoSession(undoManager)
    map.set('padding', 40)
    session.cancel()
    expect(update).toHaveBeenCalled()
  })

  it('cancel without writes is a no-op', () => {
    const { map, undoManager } = setup()
    map.set('padding', 8)
    undoManager.stopCapturing()
    const session = beginDragUndoSession(undoManager)
    session.cancel()
    expect(map.get('padding')).toBe(8)
    expect(undoManager.undoStack).toHaveLength(1)
  })

  it('restores the capture timeout only when the outermost session closes', () => {
    const { undoManager } = setup()
    const outer = beginDragUndoSession(undoManager)
    const inner = beginDragUndoSession(undoManager)
    inner.end()
    expect(undoManager.captureTimeout).toBe(Number.MAX_SAFE_INTEGER)
    outer.end()
    expect(undoManager.captureTimeout).toBe(500)
  })

  it('ending a session twice does not double-close', () => {
    const { undoManager } = setup()
    const outer = beginDragUndoSession(undoManager)
    const inner = beginDragUndoSession(undoManager)
    inner.end()
    inner.end()
    expect(undoManager.captureTimeout).toBe(Number.MAX_SAFE_INTEGER)
    outer.end()
    expect(undoManager.captureTimeout).toBe(500)
  })
})
