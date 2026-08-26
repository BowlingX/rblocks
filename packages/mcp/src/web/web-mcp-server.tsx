'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

import type { DocumentNavigationContextValue } from '@rblocks/core/editor/document-navigation.js'

import { useApolloClient } from '@apollo/client/react'
import { useWebMCP } from '@mcp-b/react-webmcp'
import {
  useCurrentUserPermissions,
  useIsPreviewRoute,
  useWorkspaceConfig,
  useWorkspaceTarget,
  type WorkspaceTarget,
} from '@rblocks/core/app'
import {
  useDocumentNavigation,
  useDocumentSyncStore,
  useEditorStoreApi,
} from '@rblocks/core/editor'
import { useOptionalHocuspocusProvider } from '@rblocks/core/sync'
import {
  createEditingPresence,
  EDITING_ROOT_DOC,
  type EditingPresence,
} from '@rblocks/core/sync/awareness'

import type { ComponentDescriptor } from '#registry/project-schema.js'
import type { EditContext } from '#tools/edit-core.js'

import { projectDocumentTypeRegistry } from '#registry/document-types.js'
import { projectSchemaRegistry } from '#registry/project-schema.js'
import {
  DESCRIBE_DESCRIPTION,
  DescribeInputSchema,
  describeComponents,
  LIST_DESCRIPTION,
  listComponents,
} from '#tools/components.js'
import {
  LIVE_CONTENT_NOTE,
  liveFieldsOf,
  METADATA_NOTE,
  readLiveFields,
} from '#tools/live-document.js'
import { jsonResult } from '#tools/result.js'

import { graphQLClientOver } from './apollo-adapter.js'
import { invalidArguments } from './arguments.js'
import {
  EDIT_OPEN_DOCUMENT_DESCRIPTION,
  EditOpenDocumentInput,
  runOpenDocumentEdit,
} from './edit-open-document.js'
import { editorSnapshotOf, routeOf } from './editor-snapshot.js'

const CONTEXT_DESCRIPTION = [
  'Describe what the editor shows right now: the open document (id, variant,',
  'name, type, sync state), the route with the `kind` and `rowId` that',
  'find_documents, get_document and edit_document take, the symbols drilled',
  'into, and the node selected in the canvas. Nothing is cached; call it',
  'again after the user navigates or selects.',
].join(' ')

const OPEN_DOCUMENT_DESCRIPTION = [
  'Read the document open in the editor live from the editing session,',
  LIVE_CONTENT_NOTE,
  'When the editor is drilled into a symbol, `symbolId` is set and the content',
  "is the symbol's own document.",
  METADATA_NOTE,
  '`names` are editor-facing node labels by node id.',
].join(' ')

const READ_ONLY = { readOnlyHint: true, idempotentHint: true } as const

interface OpenDocument {
  target: WorkspaceTarget
  nav: DocumentNavigationContextValue
}

function openDocumentIdentity({ target, nav }: OpenDocument) {
  return {
    ...routeOf(target),
    documentId: nav.currentDoc.documentId,
    variantId: useDocumentSyncStore.getState().activeVariantId,
    symbolId: nav.stack.at(-1)?.symbolId ?? null,
  }
}

function useEditContext(): EditContext {
  const { schemaRegistry, documentTypeRegistry = {} } = useWorkspaceConfig()
  const client = useApolloClient()
  return useMemo(
    () => ({
      gql: graphQLClientOver(client),
      components: projectSchemaRegistry(schemaRegistry),
      schemaRegistry,
      documentTypes: projectDocumentTypeRegistry(documentTypeRegistry),
      documentTypeRegistry,
    }),
    [client, schemaRegistry, documentTypeRegistry],
  )
}

function ComponentTools({ components }: { components: ComponentDescriptor[] }) {
  useWebMCP({
    name: 'list_components',
    description: LIST_DESCRIPTION,
    annotations: { title: 'List components', ...READ_ONLY },
    execute: () => listComponents(components),
  })

  useWebMCP({
    name: 'describe_component',
    description: DESCRIBE_DESCRIPTION,
    inputSchema: DescribeInputSchema,
    annotations: { title: 'Describe components', ...READ_ONLY },
    execute: (input) => {
      const parsed = DescribeInputSchema.safeParse(input)
      return parsed.success
        ? describeComponents(components, parsed.data)
        : invalidArguments(parsed.error)
    },
  })

  return null
}

function OpenDocumentTool(open: OpenDocument) {
  useWebMCP({
    name: 'get_open_document',
    description: OPEN_DOCUMENT_DESCRIPTION,
    annotations: { title: 'Open document', ...READ_ONLY },
    execute: () =>
      jsonResult({
        ...openDocumentIdentity(open),
        ...liveFieldsOf(readLiveFields(open.nav.currentDoc)),
      }),
  })
  return null
}

function EditOpenDocumentTool({
  ctx,
  ...open
}: OpenDocument & { ctx: EditContext }) {
  const provider = useOptionalHocuspocusProvider()
  const docKey = open.nav.stack.at(-1)?.symbolId ?? EDITING_ROOT_DOC
  const editingRef = useRef<EditingPresence | null>(null)
  useEffect(() => {
    const editing = createEditingPresence(provider?.awareness, docKey)
    editingRef.current = editing
    return () => {
      editing.dispose()
      editingRef.current = null
    }
  }, [provider, docKey])

  useWebMCP({
    name: 'edit_open_document',
    description: EDIT_OPEN_DOCUMENT_DESCRIPTION,
    inputSchema: EditOpenDocumentInput,
    annotations: {
      title: 'Edit open document',
      readOnlyHint: false,
      openWorldHint: false,
    },
    execute: (input) =>
      runOpenDocumentEdit(
        {
          ...ctx,
          doc: open.nav.currentDoc,
          editing: editingRef.current ?? createEditingPresence(null),
          isReady: () => useDocumentSyncStore.getState().lifecycle === 'ready',
          identity: () => openDocumentIdentity(open),
        },
        input,
      ),
  })
  return null
}

function OpenDocumentTools({
  ctx,
  ...open
}: OpenDocument & { ctx: EditContext }) {
  const { can } = useCurrentUserPermissions()
  return (
    <>
      <OpenDocumentTool {...open} />
      {can('content_write') ? (
        <EditOpenDocumentTool {...open} ctx={ctx} />
      ) : null}
    </>
  )
}

function EditorTools() {
  const target = useWorkspaceTarget()
  const preview = useIsPreviewRoute()
  const nav = useDocumentNavigation()
  const storeApi = useEditorStoreApi()
  const ctx = useEditContext()

  useWebMCP({
    name: 'get_editor_context',
    description: CONTEXT_DESCRIPTION,
    annotations: { title: 'Editor context', ...READ_ONLY },
    execute: () =>
      jsonResult(
        editorSnapshotOf({
          target,
          preview,
          nav,
          sync: useDocumentSyncStore.getState(),
          selection: storeApi.getState(),
        }),
      ),
  })

  return (
    <>
      <ComponentTools components={ctx.components} />
      {nav && target ? (
        <OpenDocumentTools target={target} nav={nav} ctx={ctx} />
      ) : null}
    </>
  )
}

function hasModelContext() {
  if (typeof document === 'undefined') return false
  return 'modelContext' in document || 'modelContext' in navigator
}

/** Exposes the editor as WebMCP tools; mount as a child of `Main`. Renders nothing without `document.modelContext`. */
export function WebMcpServer() {
  const [available] = useState(hasModelContext)
  return available ? <EditorTools /> : null
}
