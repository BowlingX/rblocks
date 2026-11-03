'use client'

import { useMemo } from 'react'

import { useUndoManager } from '@rblocks/core/internal/editor/undo-context.jsx'

import { DocumentStatusReporter } from './document-status.js'
import { type SessionStatus } from './session-status.js'

/** Reports `document.status` with the history of the enclosing undo manager. */
export function HistoryStatus({ session }: { session: SessionStatus }) {
  const { canUndo, canRedo } = useUndoManager()
  const history = useMemo(() => ({ canUndo, canRedo }), [canUndo, canRedo])
  return <DocumentStatusReporter session={session} history={history} />
}
