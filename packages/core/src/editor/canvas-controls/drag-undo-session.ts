import type * as Y from 'yjs'

export interface DragUndoSession {
  end: () => void
  cancel: () => void
}

interface ActiveSessionState {
  depth: number
  originalTimeout: number
}

const activeSessions = new WeakMap<Y.UndoManager, ActiveSessionState>()

export function beginDragUndoSession(
  undoManager: Y.UndoManager,
): DragUndoSession {
  let state = activeSessions.get(undoManager)
  if (!state) {
    state = { depth: 0, originalTimeout: undoManager.captureTimeout }
    activeSessions.set(undoManager, state)
    undoManager.stopCapturing()
    undoManager.captureTimeout = Number.MAX_SAFE_INTEGER
  }
  state.depth += 1
  const stackLength = undoManager.undoStack.length
  let ended = false

  const finish = () => {
    if (ended) return false
    ended = true
    state.depth -= 1
    if (state.depth > 0) return false
    activeSessions.delete(undoManager)
    undoManager.captureTimeout = state.originalTimeout
    undoManager.stopCapturing()
    return true
  }

  return {
    end() {
      finish()
    },
    cancel() {
      // Reverting through undo()/clear() keeps the manager's bookkeeping and
      // stack events intact — mutating undoStack directly desyncs both.
      const closedOutermost = finish()
      if (closedOutermost && undoManager.undoStack.length > stackLength) {
        undoManager.undo()
        undoManager.clear(false, true)
      }
    },
  }
}
