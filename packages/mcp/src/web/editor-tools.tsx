'use client'

import { useEffect, useMemo, useRef } from 'react'

import type { LookupTransport } from '@rblocks/core/cms/lookups'
import type { DocumentNavigationContextValue } from '@rblocks/core/internal/editor/document-navigation.jsx'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'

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
import * as z from 'zod'

import type { ComponentDescriptor } from '#registry/project-schema.js'
import type { EditContext } from '#tools/edit-core.js'

import { LOOKUP_TIMEOUT_MS } from '#edit/lookup-values.js'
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
  ITEM_ID_NOTE,
  LIVE_CONTENT_NOTE,
  METADATA_NOTE,
  NodeIdsSchema,
  nodesDescription,
  readLiveFields,
  readLiveNodes,
} from '#tools/live-document.js'
import {
  SEARCH_LOOKUP_DESCRIPTION,
  searchLookup,
  searchLookupInput,
} from '#tools/lookups.js'
import { jsonResult } from '#tools/result.js'

import type { WebMcpServerProps } from './web-mcp-server.js'

import { graphQLClientOver } from './apollo-adapter.js'
import {
  EDIT_OPEN_DOCUMENT_DESCRIPTION,
  EditOpenDocumentInput,
  runOpenDocumentEdit,
} from './edit-open-document.js'
import { editorSnapshotOf, routeOf } from './editor-snapshot.js'
import { ScreenshotTool } from './screenshot-tool.js'
import { guarded, invalidArguments, READ_ONLY } from './tool-call.js'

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
  ITEM_ID_NOTE,
  METADATA_NOTE,
  '`names` are editor-facing node labels by node id.',
  'get_open_document_nodes re-reads single nodes afterwards.',
].join(' ')

const OPEN_DOCUMENT_NODES_DESCRIPTION = nodesDescription(
  'the document open in the editor',
  'get_open_document',
)

const OpenDocumentNodesInput = z.strictObject({ nodes: NodeIdsSchema })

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

const NO_DOCUMENT_TYPES: DocumentTypeRegistry = {}

function useEditContext(): EditContext {
  const {
    schemaRegistry,
    documentTypeRegistry = NO_DOCUMENT_TYPES,
    lookup,
  } = useWorkspaceConfig()
  const client = useApolloClient()
  return useMemo(
    () => ({
      gql: graphQLClientOver(client),
      components: projectSchemaRegistry(schemaRegistry),
      schemaRegistry,
      documentTypes: projectDocumentTypeRegistry(documentTypeRegistry),
      documentTypeRegistry,
      lookup,
    }),
    [client, schemaRegistry, documentTypeRegistry, lookup],
  )
}

function SearchLookupTool({
  transport,
  inputSchema,
}: {
  transport: LookupTransport
  inputSchema: NonNullable<ReturnType<typeof searchLookupInput>>
}) {
  useWebMCP({
    name: 'search_lookup',
    description: SEARCH_LOOKUP_DESCRIPTION,
    inputSchema,
    annotations: { title: 'Search lookup', ...READ_ONLY },
    execute: guarded('search_lookup', async (input) => {
      const parsed = inputSchema.safeParse(input)
      return parsed.success
        ? jsonResult(
            await searchLookup(
              transport,
              parsed.data,
              AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
            ),
          )
        : invalidArguments(parsed.error)
    }),
  })
  return null
}

function LookupTools({ ctx }: { ctx: EditContext }) {
  const inputSchema = useMemo(
    () => searchLookupInput([...ctx.components, ...ctx.documentTypes]),
    [ctx.components, ctx.documentTypes],
  )
  return ctx.lookup && inputSchema ? (
    <SearchLookupTool transport={ctx.lookup} inputSchema={inputSchema} />
  ) : null
}

function ComponentTools({ components }: { components: ComponentDescriptor[] }) {
  useWebMCP({
    name: 'list_components',
    description: LIST_DESCRIPTION,
    annotations: { title: 'List components', ...READ_ONLY },
    execute: guarded('list_components', () => listComponents(components)),
  })

  useWebMCP({
    name: 'describe_component',
    description: DESCRIBE_DESCRIPTION,
    inputSchema: DescribeInputSchema,
    annotations: { title: 'Describe components', ...READ_ONLY },
    execute: guarded('describe_component', (input) => {
      const parsed = DescribeInputSchema.safeParse(input)
      return parsed.success
        ? describeComponents(components, parsed.data)
        : invalidArguments(parsed.error)
    }),
  })

  return null
}

function OpenDocumentTool(open: OpenDocument) {
  useWebMCP({
    name: 'get_open_document',
    description: OPEN_DOCUMENT_DESCRIPTION,
    annotations: { title: 'Open document', ...READ_ONLY },
    execute: guarded('get_open_document', () =>
      jsonResult({
        ...openDocumentIdentity(open),
        ...readLiveFields(open.nav.currentDoc),
      }),
    ),
  })

  useWebMCP({
    name: 'get_open_document_nodes',
    description: OPEN_DOCUMENT_NODES_DESCRIPTION,
    inputSchema: OpenDocumentNodesInput,
    annotations: { title: 'Open document nodes', ...READ_ONLY },
    execute: guarded('get_open_document_nodes', (input) => {
      const parsed = OpenDocumentNodesInput.safeParse(input)
      return parsed.success
        ? jsonResult({
            ...openDocumentIdentity(open),
            ...readLiveNodes(open.nav.currentDoc, parsed.data.nodes),
          })
        : invalidArguments(parsed.error)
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
  const openRef = useRef(open)
  useEffect(() => {
    openRef.current = open
  })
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
    // oxlint-disable-next-line react/refs -- guarded only wraps the handler; the ref is read when the tool runs
    execute: guarded('edit_open_document', (input) =>
      runOpenDocumentEdit(
        {
          ...ctx,
          editing: editingRef.current ?? createEditingPresence(null),
          isReady: () => useDocumentSyncStore.getState().lifecycle === 'ready',
          current: () => ({
            doc: openRef.current.nav.currentDoc,
            identity: openDocumentIdentity(openRef.current),
          }),
        },
        input,
      ),
    ),
  })
  return null
}

function SessionEditTool(props: OpenDocument & { ctx: EditContext }) {
  const { can } = useCurrentUserPermissions()
  return can('content_write') ? <EditOpenDocumentTool {...props} /> : null
}

function OpenDocumentTools({
  ctx,
  canEdit,
  ...open
}: OpenDocument & { ctx: EditContext; canEdit?: boolean }) {
  return (
    <>
      <OpenDocumentTool {...open} />
      <ScreenshotTool />
      {canEdit === undefined ? (
        <SessionEditTool {...open} ctx={ctx} />
      ) : (
        canEdit && <EditOpenDocumentTool {...open} ctx={ctx} />
      )}
    </>
  )
}

export function EditorTools({ canEdit }: WebMcpServerProps) {
  const target = useWorkspaceTarget()
  const preview = useIsPreviewRoute()
  const nav = useDocumentNavigation()
  const storeApi = useEditorStoreApi()
  const ctx = useEditContext()

  useWebMCP({
    name: 'get_editor_context',
    description: CONTEXT_DESCRIPTION,
    annotations: { title: 'Editor context', ...READ_ONLY },
    execute: guarded('get_editor_context', () =>
      jsonResult(
        editorSnapshotOf({
          target,
          preview,
          nav,
          sync: useDocumentSyncStore.getState(),
          selection: storeApi.getState(),
        }),
      ),
    ),
  })

  return (
    <>
      <ComponentTools components={ctx.components} />
      <LookupTools ctx={ctx} />
      {nav && target ? (
        <OpenDocumentTools
          target={target}
          nav={nav}
          ctx={ctx}
          canEdit={canEdit}
        />
      ) : null}
    </>
  )
}
