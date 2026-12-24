'use client'

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'
import type * as Y from 'yjs'

import { RichTextValueEditor } from '@rblocks/core/internal/cms/renderer/rich-text-value-editor.jsx'
import {
  domPathIn,
  indexPathIn,
} from '@rblocks/core/internal/editor/presence/remote-editing/field-dom-path.js'
import { UndoManagerProvider } from '@rblocks/core/internal/editor/undo-context.jsx'
import { setPath } from '@rblocks/core/internal/utils/set-path/index.js'
import { isRichText } from '@rblocks/core/internal/yjs/proxy/richtext.js'
import { RemoteCaretFlags } from '@rblocks/core/tiptap/extensions'
import { get } from 'es-toolkit/compat'

import type { DocumentField, FormTarget } from '#protocol'

import { Configured, useBridge } from '#bridge'
import { useHistoryHandlers } from '#commands'
import {
  type FormDocument,
  type FormValues,
  formSchemaOf,
  formValuesOf,
} from '#inspector/form-source.js'
import {
  type AttachedHost,
  attachedHost,
  FieldSession,
  richtextFieldOptions,
  useRichtextBridge,
} from '#richtext'

import { useInsetStyle } from './editor-insets.js'
import { HistoryStatus } from './history-status.js'
import styles from './richtext-surface.module.css'
import { IN_MEMORY_SESSION, type SessionStatus } from './session-status.js'

type Doc = PageDocument<SchemaRegistry>

export interface RichtextSurfaceProps {
  /** The open document whose field the editor edits. */
  doc: Doc
  /** The types whose properties the document can have, for a field of its properties. */
  documentTypes?: DocumentTypeRegistry | undefined
  /** The field to edit, by its index path (`items.0.body`). */
  field: DocumentField
  /** The document part of `document.status`; a document opened without a session by default. */
  session?: SessionStatus
}

const EMPTY_FIELD = { type: 'doc', content: [] }

/** Marks the start of a field the document holds no text for, which undo leaves alone. */
const STARTED = Symbol('richtextStarted')

function fragmentAt(values: unknown, domPath: string) {
  const path = indexPathIn(values, domPath)
  const value: unknown = path && get(values, path.split('.'))
  return isRichText(value) ? value.fragment : null
}

function useFragment(ydoc: Y.Doc, { read }: FormValues, domPath: string) {
  const subscribe = useCallback(
    (changed: () => void) => {
      ydoc.on('afterTransaction', changed)
      return () => ydoc.off('afterTransaction', changed)
    },
    [ydoc],
  )
  return useSyncExternalStore(subscribe, () => fragmentAt(read(), domPath))
}

/** Gives a field without text yet an empty one to edit, unless what would hold it is gone. */
function startField(ydoc: Y.Doc, { read, write }: FormValues, path: string) {
  if (fragmentAt(read(), path)) return
  ydoc.transact(() => {
    const target = write()
    if (target) setPath(target, path.split('.'), EMPTY_FIELD)
  }, STARTED)
}

/** Starts a field once the document can be edited, and never again, so one that goes away stays gone. */
function useStartedField(ydoc: Y.Doc, values: FormValues, fieldPath: string) {
  const { readOnly } = useBridge().configure
  const started = useRef(false)
  useEffect(() => {
    if (started.current || readOnly) return
    started.current = true
    startField(ydoc, values, fieldPath)
  }, [ydoc, values, fieldPath, readOnly])
}

function formTargetOf(field: DocumentField): FormTarget {
  return field.kind === 'node'
    ? { kind: 'node', nodeId: field.nodeId }
    : { kind: 'document' }
}

function fieldOptions(
  document: FormDocument,
  target: FormTarget,
  fieldPath: string,
) {
  if (target.kind === 'node' && !document.doc.getNodeType(target.nodeId)) {
    return null
  }
  const form = formSchemaOf(document, target)
  return form && richtextFieldOptions(form.schema, fieldPath)
}

/** Where the document holds `field` and what its editor adapts to; null for one its schema lacks. */
function resolveField(document: FormDocument, field: DocumentField) {
  const target = formTargetOf(field)
  const values = formValuesOf(document, target)
  const options = fieldOptions(document, target, field.fieldPath)
  const domPath = domPathIn(values.read(), field.fieldPath)
  return options && domPath ? { values, options, domPath } : null
}

type Field = NonNullable<ReturnType<typeof resolveField>>

function FieldView({
  doc,
  field,
  host,
  shown: { values, options, domPath },
}: {
  doc: Doc
  field: DocumentField
  host: AttachedHost
  shown: Field
}) {
  const { readOnly } = useBridge().configure
  const style = useInsetStyle()
  useStartedField(doc.ydoc, values, field.fieldPath)
  const fragment = useFragment(doc.ydoc, values, domPath)
  if (!fragment) return null
  return (
    <div className={styles['root']} style={style}>
      <RichTextValueEditor
        {...options}
        placeholder={null}
        fragment={fragment}
        editable={!readOnly}
        focusOnMount
      >
        {(editor) => (
          <>
            <RemoteCaretFlags editor={editor} />
            {!readOnly && (
              <FieldSession
                {...options}
                editor={editor}
                field={field}
                attach={host.attach}
              />
            )}
          </>
        )}
      </RichTextValueEditor>
    </div>
  )
}

function FullScreenEditor({ doc, documentTypes, field }: RichtextSurfaceProps) {
  const [shown] = useState(() => resolveField({ doc, documentTypes }, field))
  const [host] = useState(() => attachedHost(field))
  useHistoryHandlers(doc)
  useRichtextBridge(host)
  return (
    shown && <FieldView doc={doc} field={field} host={host} shown={shown} />
  )
}

/**
 * The full screen richtext editor of the native page: edits one richtext
 * field of an open document, of a node or of its properties, with the caret at
 * its end, in the editor's own styles rather than its component's, says
 * `richtext.activated` with the field's tools and streams `richtext.state`
 * and `document.status`, answering native's richtext, history and asset
 * metadata messages.
 * Starts a field the document holds no text for, renders nothing for one its
 * schema lacks, and ends editing once the field goes away. Renders inside
 * `BridgeSession` and an intl provider; the carets of an enclosing room's
 * users show in the field.
 */
export function RichtextSurface({
  session = IN_MEMORY_SESSION,
  ...props
}: RichtextSurfaceProps) {
  const { doc, field } = props
  return (
    <UndoManagerProvider undoManager={doc.undoManager}>
      <HistoryStatus session={session} />
      <Configured>
        <FullScreenEditor key={JSON.stringify(field)} {...props} />
      </Configured>
    </UndoManagerProvider>
  )
}
