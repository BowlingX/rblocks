'use client'

import { type ReactNode, useCallback, useMemo, useState } from 'react'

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
import { useStore } from 'zustand'

import type { Point } from '#protocol'

import { Configured } from '#bridge'
import { NativeCanvas } from '#canvas'
import { useCommandHandlers } from '#commands'
import { useOverlayReporter } from '#measure'
import { useOutlineBridge } from '#outline'
import {
  canvasRichTextActivation,
  claimPoint,
  createRichtextStore,
  EditMask,
  RichtextContext,
  type RichtextStore,
  useCanvasRichtext,
} from '#richtext'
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

function SurfaceBridges({
  doc,
  richtext,
}: {
  doc: Doc
  richtext: RichtextStore
}) {
  const claim = useCallback(
    (point: Point) => claimPoint(richtext, point),
    [richtext],
  )
  useSelectionBridge(doc, claim)
  useCanvasRichtext(doc, richtext)
  useOverlayReporter(doc)
  useOutlineBridge(doc)
  useCommandHandlers(doc)
  return null
}

function EditingCanvas({
  doc,
  content,
  richtext,
}: {
  doc: Doc
  content: ReactNode
  richtext: RichtextStore
}) {
  const editingFrame = useStore(richtext, (state) => state.target?.frameId)
  return (
    <NativeCanvas
      content={content}
      docKey={doc.ydoc.guid}
      overlay={<EditMask />}
      interactiveFrameId={editingFrame}
    >
      <SurfaceBridges doc={doc} richtext={richtext} />
    </NativeCanvas>
  )
}

/**
 * The canvas surface of the native page: renders an open document in the
 * canvas frames and streams its overlay, selection, outline and status to
 * native, answering native's camera, selection, node, outline, richtext and
 * history messages. Double taps and double clicks edit richtext in place.
 * Renders inside `BridgeSession` and an intl provider; the overlay shows what
 * the users of an enclosing `RemotePresence` edit.
 */
export function CanvasSurface({
  doc,
  registry,
  externalDataStore,
  session = IN_MEMORY_SESSION,
}: CanvasSurfaceProps) {
  const [selection] = useState(createSelectionStore)
  const [richtext] = useState(() => createRichtextStore())
  const content = useMemo(
    () => (
      <PageRenderer
        doc={doc}
        registry={registry}
        externalDataStore={externalDataStore}
        editorMode
        richTextActivation={canvasRichTextActivation}
      />
    ),
    [doc, registry, externalDataStore],
  )
  return (
    <UndoManagerProvider undoManager={doc.undoManager}>
      <HistoryStatus session={session} />
      <SelectionContext value={selection}>
        <RichtextContext value={richtext}>
          <Configured>
            <EditingCanvas doc={doc} content={content} richtext={richtext} />
          </Configured>
        </RichtextContext>
      </SelectionContext>
    </UndoManagerProvider>
  )
}
