'use client'

import { useMemo, useState } from 'react'

import {
  type ComponentRegistry,
  type ExternalDataStore,
  type PageDocument,
  PageRenderer,
  type SchemaRegistry,
} from '@rblocks/core/cms'
import {
  UndoManagerProvider,
  useUndoManager,
} from '@rblocks/core/internal/editor/undo-context.jsx'

import { NativeCanvas } from '#canvas'
import { useCommandHandlers } from '#commands'
import { useOverlayReporter } from '#measure'
import { useOutlineBridge } from '#outline'
import { usePresenceBridge } from '#presence'
import {
  createSelectionStore,
  SelectionContext,
  useSelectionBridge,
} from '#selection'

import { DocumentStatusReporter } from './document-status.js'
import { IN_MEMORY_SESSION, type SessionStatus } from './session-status.js'

type Doc = PageDocument<SchemaRegistry>

export interface CanvasSurfaceProps {
  /** The open document the canvas renders and edits. */
  doc: Doc
  registry: ComponentRegistry<SchemaRegistry>
  externalDataStore?: ExternalDataStore<SchemaRegistry>
  /** The document part of `document.status`; a document opened without a session by default. */
  session?: SessionStatus
}

function HistoryStatus({ session }: { session: SessionStatus }) {
  const { canUndo, canRedo } = useUndoManager()
  const history = useMemo(() => ({ canUndo, canRedo }), [canUndo, canRedo])
  return <DocumentStatusReporter session={session} history={history} />
}

function SurfaceBridges({ doc }: { doc: Doc }) {
  const users = usePresenceBridge()
  useSelectionBridge(doc)
  useOverlayReporter(doc, users)
  useOutlineBridge(doc)
  useCommandHandlers(doc)
  return null
}

/**
 * The canvas surface of the native page: renders an open document in the
 * canvas frames and streams its overlay, selection, outline, presence and
 * status to native, answering native's camera, selection, node, outline and
 * history messages. Renders inside `BridgeSession` and an intl provider; in
 * an open room it also claims the selection as edited.
 */
export function CanvasSurface({
  doc,
  registry,
  externalDataStore,
  session = IN_MEMORY_SESSION,
}: CanvasSurfaceProps) {
  const [selection] = useState(createSelectionStore)
  const content = useMemo(
    () => (
      <PageRenderer
        doc={doc}
        registry={registry}
        externalDataStore={externalDataStore}
        editorMode
      />
    ),
    [doc, registry, externalDataStore],
  )
  return (
    <UndoManagerProvider undoManager={doc.undoManager}>
      <HistoryStatus session={session} />
      <SelectionContext value={selection}>
        <NativeCanvas content={content} docKey={doc.ydoc.guid}>
          <SurfaceBridges doc={doc} />
        </NativeCanvas>
      </SelectionContext>
    </UndoManagerProvider>
  )
}
