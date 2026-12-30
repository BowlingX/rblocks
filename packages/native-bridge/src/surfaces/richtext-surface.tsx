'use client'

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'
import type * as Y from 'yjs'

import { richTextFragmentIn } from '@rblocks/core/internal/cms/document/page-document-nodes.js'
import { StandaloneRichTextEditor } from '@rblocks/core/internal/cms/renderer/standalone-rich-text-editor.jsx'
import {
  domPathIn,
  indexPathIn,
} from '@rblocks/core/internal/editor/presence/remote-editing/field-dom-path.js'
import { UndoManagerProvider } from '@rblocks/core/internal/editor/undo-context.jsx'
import { setPath } from '@rblocks/core/internal/utils/set-path/index.js'
import { getYTarget } from '@rblocks/core/internal/yjs/proxy/unwrap.js'
import { RemoteCaretFlags } from '@rblocks/core/tiptap/extensions'

import type { DocumentField, RichtextField } from '#protocol'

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
  ContentLayoutReporter,
  FieldSession,
  richtextFieldOptions,
  useRichtextBridge,
} from '#richtext'

import { EditorPage } from './editor-page.js'
import { HistoryStatus } from './history-status.js'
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

function fragmentAt(values: unknown, path: string) {
  const root = getYTarget(values)
  return root ? richTextFragmentIn(root, path) : null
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

interface FieldPaths {
  /** The index path native named the field by as it opened. */
  fieldPath: string
  /** The field's `__id`-keyed path, which follows its list item. */
  domPath: string
}

/** The index path the field has now; null once its list item is gone. */
function currentPath(values: unknown, { fieldPath, domPath }: FieldPaths) {
  return domPath === fieldPath ? fieldPath : indexPathIn(values, domPath)
}

/** Gives a field without text yet an empty one to edit, unless what would hold it is gone. */
function startField(
  ydoc: Y.Doc,
  { read, write }: FormValues,
  paths: FieldPaths,
) {
  const path = currentPath(read(), paths)
  if (!path || fragmentAt(read(), path)) return
  ydoc.transact(() => {
    const target = write()
    if (target) setPath(target, path.split('.'), EMPTY_FIELD)
  }, STARTED)
}

/** Starts a field once the document can be edited, and never again, so one that goes away stays gone. */
function useStartedField(
  ydoc: Y.Doc,
  values: FormValues,
  { fieldPath, domPath }: FieldPaths,
) {
  const { readOnly } = useBridge().configure
  const started = useRef(false)
  useEffect(() => {
    if (started.current || readOnly) return
    started.current = true
    startField(ydoc, values, { fieldPath, domPath })
  }, [ydoc, values, fieldPath, domPath, readOnly])
}

function fieldOptions(
  document: FormDocument,
  { target, fieldPath }: DocumentField,
) {
  if (target.kind === 'node' && !document.doc.getNodeType(target.nodeId)) {
    return null
  }
  const form = formSchemaOf(document, target)
  return form && richtextFieldOptions(form.schema, fieldPath)
}

/** Where the document holds `field` and what its editor adapts to; null for one its schema lacks. */
function resolveField(document: FormDocument, field: DocumentField) {
  const values = formValuesOf(document, field.target)
  const options = fieldOptions(document, field)
  const domPath = domPathIn(values.read(), field.fieldPath)
  const named: RichtextField = { kind: 'document', ...field }
  return options && domPath ? { values, options, domPath, named } : null
}

type Field = NonNullable<ReturnType<typeof resolveField>>

function FieldView({
  doc,
  field,
  host,
  shown: { values, options, domPath, named },
}: {
  doc: Doc
  field: DocumentField
  host: AttachedHost
  shown: Field
}) {
  const { readOnly } = useBridge().configure
  useStartedField(doc.ydoc, values, { fieldPath: field.fieldPath, domPath })
  const fragment = useFragment(doc.ydoc, values, domPath)
  const source = useMemo(() => fragment && { fragment }, [fragment])
  if (!source) return null
  return (
    <EditorPage>
      <StandaloneRichTextEditor
        {...options}
        placeholder={null}
        source={source}
        editable={!readOnly}
        focusOnMount
      >
        {(editor) => (
          <>
            <RemoteCaretFlags editor={editor} />
            {!readOnly && (
              <>
                <FieldSession
                  {...options}
                  editor={editor}
                  field={named}
                  attach={host.attach}
                />
                <ContentLayoutReporter editor={editor} />
              </>
            )}
          </>
        )}
      </StandaloneRichTextEditor>
    </EditorPage>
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
