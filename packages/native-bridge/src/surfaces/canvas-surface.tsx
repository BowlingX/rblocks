'use client'

import { type ReactNode, useCallback, useMemo, useState } from 'react'

import type { LookupTransport } from '@rblocks/core/cms/lookups'
import type * as z from 'zod'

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
import { IN_MEMORY_SESSION, type SessionStatus } from './session-status.js'

type Doc = PageDocument<SchemaRegistry>

export interface CanvasSurfaceProps {
  /** The open document the canvas renders and edits. */
  doc: Doc
  registry: ComponentRegistry<SchemaRegistry>
  externalDataStore?: ExternalDataStore<SchemaRegistry>
  /** Runs the lookups of the inspector's lookup fields; without one, native's lookups are answered `unsupported`. */
  lookups?: LookupTransport | undefined
  /** The site's own asset metadata, which the inspector describes and validates for native's asset library. */
  assetMetadataSchema?: z.ZodType | undefined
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
  useOverlayReporter(doc)
  useCommandHandlers(doc)
  return <OutlineBridge doc={doc} />
}

function EditingCanvas({
  doc,
  content,
  lookups,
  assetMetadataSchema,
}: {
  doc: Doc
  content: ReactNode
  lookups: LookupTransport | undefined
  assetMetadataSchema: z.ZodType | undefined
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
        lookups={lookups}
        assetMetadataSchema={assetMetadataSchema}
      />
    </NativeCanvas>
  )
}

/**
 * The canvas surface of the native page: renders an open document in the
 * canvas frames and streams its overlay, selection, outline and status to
 * native, answering native's camera, selection, node, outline, richtext,
 * inspector and history messages. Double taps and double clicks edit richtext in place.
 * Renders inside `BridgeSession` and an intl provider; the overlay shows what
 * the users of an enclosing `RemotePresence` edit.
 */
export function CanvasSurface({
  doc,
  registry,
  externalDataStore,
  lookups,
  assetMetadataSchema,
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
            <EditingCanvas
              doc={doc}
              content={content}
              lookups={lookups}
              assetMetadataSchema={assetMetadataSchema}
            />
          </Configured>
        </RichtextContext>
      </SelectionContext>
    </UndoManagerProvider>
  )
}
