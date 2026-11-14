'use client'

import {
  type CSSProperties,
  useCallback,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react'

import type {
  ComponentRegistry,
  PageDocument,
  SchemaRegistry,
} from '@rblocks/core/cms'
import type * as z from 'zod'

import { RendererContext } from '@rblocks/core/internal/cms/renderer/context.js'
import { RichTextFieldView } from '@rblocks/core/internal/cms/renderer/rich-text-field-view.jsx'
import { getRichTextMetaFromSchema } from '@rblocks/core/internal/cms/richtext/schema-meta.js'
import { fieldDomPath } from '@rblocks/core/internal/editor/presence/remote-editing/field-dom-path.js'
import { UndoManagerProvider } from '@rblocks/core/internal/editor/undo-context.jsx'
import { getFieldTitle } from '@rblocks/core/internal/schema/unwrap.js'

import type { Insets } from '#protocol'

import { Configured, useBridge } from '#bridge'
import { useHistoryHandlers } from '#commands'
import { AssetMetadataBridge } from '#inspector'
import {
  createRichtextStore,
  fullScreenRichTextActivation,
  RichtextContext,
  useFullScreenRichtext,
} from '#richtext'

import { HistoryStatus } from './history-status.js'
import styles from './richtext-surface.module.css'
import { IN_MEMORY_SESSION, type SessionStatus } from './session-status.js'

type Doc = PageDocument<SchemaRegistry>

export interface RichtextSurfaceProps {
  /** The open document whose field the editor edits. */
  doc: Doc
  registry: ComponentRegistry<SchemaRegistry>
  /** The node the edited field belongs to. */
  nodeId: string
  /** The richtext prop to edit, as an index path (`items.0.body`). */
  fieldPath: string
  /** The site's own asset metadata, which the page describes and validates for native's image edit dialog. */
  assetMetadataSchema?: z.ZodType | undefined
  /** The document part of `document.status`; a document opened without a session by default. */
  session?: SessionStatus
}

interface EditedField {
  doc: Doc
  nodeId: string
  /** The field in the `data-richtext-field` form. */
  domPath: string
  /** The field's index path, which its schema is looked up by. */
  fieldPath: string
}

function useFragment({ doc, nodeId, domPath }: EditedField) {
  const subscribe = useCallback(
    (changed: () => void) => {
      doc.ydoc.on('afterTransaction', changed)
      return () => doc.ydoc.off('afterTransaction', changed)
    },
    [doc],
  )
  return useSyncExternalStore(subscribe, () =>
    doc.getRichTextFragment(nodeId, domPath),
  )
}

function insetStyle({ top, right, bottom, left }: Insets) {
  return {
    '--inset-top': `${top}px`,
    '--inset-right': `${right}px`,
    '--inset-bottom': `${bottom}px`,
    '--inset-left': `${left}px`,
  } as CSSProperties
}

function FieldView(field: EditedField) {
  const { doc, nodeId, domPath, fieldPath } = field
  const fragment = useFragment(field)
  const { insets } = useBridge().configure
  const style = useMemo(() => insetStyle(insets), [insets])
  const schema = useMemo(
    () => doc.getNodeFieldSchema(nodeId, fieldPath) ?? undefined,
    [doc, nodeId, fieldPath],
  )
  const meta = useMemo(() => getRichTextMetaFromSchema(schema), [schema])
  useHistoryHandlers(doc)
  useFullScreenRichtext(doc)
  if (!fragment) return null
  return (
    <div className={styles['root']} style={style}>
      <RichTextFieldView
        fragment={fragment}
        nodeId={nodeId}
        fieldPath={domPath}
        {...meta}
        nodeClasses={null}
        label={schema && getFieldTitle(schema)}
      />
    </div>
  )
}

function FullScreenEditor(field: EditedField) {
  const [store] = useState(() =>
    createRichtextStore({
      frameId: null,
      nodeId: field.nodeId,
      fieldPath: field.domPath,
      initialSelection: 'end',
    }),
  )
  return (
    <RichtextContext value={store}>
      <FieldView {...field} />
    </RichtextContext>
  )
}

/**
 * The full screen richtext editor of the native page: edits one richtext
 * field of an open document with the caret at its end, in the editor's own
 * styles rather than its component's, says
 * `richtext.activated` with the field's tools and streams `richtext.state`
 * and `document.status`, answering native's richtext, history and asset
 * metadata messages.
 * Renders nothing for a field the document does not hold, and ends editing
 * once the field goes away. Renders inside `BridgeSession` and an intl
 * provider; the carets of an enclosing room's users show in the field.
 */
export function RichtextSurface({
  doc,
  registry,
  nodeId,
  fieldPath,
  assetMetadataSchema,
  session = IN_MEMORY_SESSION,
}: RichtextSurfaceProps) {
  const domPath = useMemo(
    () => fieldDomPath(doc, nodeId, fieldPath),
    [doc, nodeId, fieldPath],
  )
  const renderer = useMemo(
    () => ({
      doc,
      registry,
      editorMode: true,
      richTextActivation: fullScreenRichTextActivation,
    }),
    [doc, registry],
  )
  return (
    <UndoManagerProvider undoManager={doc.undoManager}>
      <HistoryStatus session={session} />
      <RendererContext value={renderer}>
        <Configured>
          <AssetMetadataBridge assetMetadataSchema={assetMetadataSchema} />
          {domPath && (
            <FullScreenEditor
              key={`${nodeId}\u0000${domPath}`}
              doc={doc}
              nodeId={nodeId}
              domPath={domPath}
              fieldPath={fieldPath}
            />
          )}
        </Configured>
      </RendererContext>
    </UndoManagerProvider>
  )
}
