'use client'

import { type ReactNode, useCallback, useMemo, useState } from 'react'

import type { LookupTransport } from '@rblocks/core/cms/lookups'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'

import {
  type ComponentRegistry,
  type ExternalDataStore,
  type PageDocument,
  PageRenderer,
  type SchemaRegistry,
} from '@rblocks/core/cms'
import { UndoManagerProvider } from '@rblocks/core/internal/editor/undo-context.jsx'
import { useStore } from 'zustand'

import type { Point } from '#protocol'

import { Configured } from '#bridge'
import { NativeCanvas } from '#canvas'
import { useCommandHandlers } from '#commands'
import { InspectorBridge } from '#inspector'
import { useOverlayReporter } from '#measure'
import {
  createEditorApis,
  EditorApisContext,
  SelectedNodeReport,
  useNodeActions,
  useNodeKnobs,
  useNodeQueries,
} from '#nodes'
import { OutlineBridge } from '#outline'
import {
  canvasRichTextActivation,
  claimPoint,
  createRichtextStore,
  EditMask,
  RichtextContext,
  useCanvasRichtext,
  useRichtext,
} from '#richtext'
import {
  createSelectionStore,
  SelectionContext,
  useSelectionBridge,
} from '#selection'

import { HistoryStatus } from './history-status.js'
import { usePointerHover } from './pointer-hover.js'
import { PointerPresence } from './pointer-presence.js'
import { IN_MEMORY_SESSION, type SessionStatus } from './session-status.js'
import { useSymbolOpening } from './symbol-opening.js'

type Doc = PageDocument<SchemaRegistry>

export interface CanvasSurfaceProps {
  /** The open document the canvas renders and edits. */
  doc: Doc
  registry: ComponentRegistry<SchemaRegistry>
  /** The types whose properties the document can have; without them, native's inspector finds no form for the document. */
  documentTypes?: DocumentTypeRegistry | undefined
  externalDataStore?: ExternalDataStore<SchemaRegistry>
  /** Runs the lookups of the inspector's lookup fields; without one, native's lookups are answered `unsupported`. */
  lookups?: LookupTransport | undefined
  /** The document part of `document.status`; a document opened without a session by default. */
  session?: SessionStatus
}

function SurfaceBridges({ doc }: { doc: Doc }) {
  const richtext = useRichtext()
  const claim = useCallback(
    (point: Point) => claimPoint(richtext, point),
    [richtext],
  )
  useSelectionBridge(doc, claim)
  useCanvasRichtext(doc)
  usePointerHover(doc)
  useSymbolOpening(doc)
  useOverlayReporter(doc)
  useCommandHandlers(doc)
  useNodeQueries(doc)
  useNodeActions(doc)
  useNodeKnobs(doc)
  return (
    <>
      <SelectedNodeReport doc={doc} />
      <OutlineBridge doc={doc} />
      <PointerPresence docId={doc.ydoc.guid} />
    </>
  )
}

function EditingCanvas({
  doc,
  documentTypes,
  content,
  externalDataStore,
  lookups,
}: {
  doc: Doc
  documentTypes: DocumentTypeRegistry | undefined
  content: ReactNode
  externalDataStore: ExternalDataStore<SchemaRegistry> | undefined
  lookups: LookupTransport | undefined
}) {
  const editingFrame = useStore(useRichtext(), (state) => state.target?.frameId)
  return (
    <NativeCanvas
      content={content}
      docKey={doc.ydoc.guid}
      overlay={<EditMask />}
      interactiveFrameId={editingFrame}
    >
      <SurfaceBridges doc={doc} />
      <InspectorBridge
        doc={doc}
        documentTypes={documentTypes}
        externalDataStore={externalDataStore}
        lookups={lookups}
      />
    </NativeCanvas>
  )
}

/**
 * The canvas surface of the native page: renders an open document in the
 * canvas frames and streams its overlay, selection, outline and status to
 * native, answering native's camera, selection, node, drag, outline, richtext,
 * inspector, asset metadata and history messages. Double clicks and long
 * presses edit richtext in place, and a double click on a symbol asks native
 * to open it.
 * Renders inside `BridgeSession` and an intl provider; the overlay shows what
 * the users of an enclosing `RemotePresence` edit, and in a room the canvas
 * shares the native user's pointer and reports the other users'.
 */
export function CanvasSurface({
  doc,
  registry,
  documentTypes,
  externalDataStore,
  lookups,
  session = IN_MEMORY_SESSION,
}: CanvasSurfaceProps) {
  const [selection] = useState(createSelectionStore)
  const [richtext] = useState(() => createRichtextStore())
  const [apis] = useState(createEditorApis)
  const content = useMemo(
    () => (
      <PageRenderer
        doc={doc}
        registry={registry}
        externalDataStore={externalDataStore}
        editorMode
        richTextActivation={canvasRichTextActivation}
        registerEditorApi={apis.register}
      />
    ),
    [doc, registry, externalDataStore, apis],
  )
  return (
    <UndoManagerProvider undoManager={doc.undoManager}>
      <HistoryStatus session={session} />
      <SelectionContext value={selection}>
        <RichtextContext value={richtext}>
          <EditorApisContext value={apis}>
            <Configured>
              <EditingCanvas
                doc={doc}
                documentTypes={documentTypes}
                content={content}
                externalDataStore={externalDataStore}
                lookups={lookups}
              />
            </Configured>
          </EditorApisContext>
        </RichtextContext>
      </SelectionContext>
    </UndoManagerProvider>
  )
}
