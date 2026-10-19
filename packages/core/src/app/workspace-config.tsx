'use client'

import { type ReactNode, createContext, use } from 'react'

import type { DocumentListRead } from '#app/editor-resolve.js'
import type {
  ComponentRegistry,
  ExternalPreview,
  ResolveAction,
  SchemaRegistry,
} from '#cms'
import type { LookupTransport } from '#cms/lookups'
import type { AssetMetadataSchema } from '#fields/asset/types.js'
import type { CollectionRegistry, DocumentTypeRegistry } from '#schema'
import type { DocumentHrefResolver } from '#tiptap/renderers'
import type { CustomControls } from '#ui/form/json-form'

export interface WorkspaceConfigValue {
  /** Schema-only registry, used to instantiate the Yjs-backed `PageDocument`. */
  schemaRegistry: SchemaRegistry
  componentRegistry: ComponentRegistry<SchemaRegistry>
  /** Optional registry of document-type schemas. When non-empty, top-level documents must pick a type at creation. */
  documentTypeRegistry?: DocumentTypeRegistry
  /** Collections the CMS view manages, keyed by their `name`. */
  collections?: CollectionRegistry
  /** Optional extra fields for the asset metadata form, flat-merged after the built-in `altText`/`tags` fields. */
  assetMetadataSchema?: AssetMetadataSchema
  /** external data resolver */
  resolve?: ResolveAction
  /** `resolve` with document lists read another way, such as pinning the open variant or reading live. */
  resolveWith?: (read: DocumentListRead) => ResolveAction
  /** Runs the requests of lookup fields and in-editor agent tools. */
  lookup?: LookupTransport
  /** Per-resolver synchronous preview builders shown by the editor store while a resolve is in flight. */
  previews?: Record<string, ExternalPreview>
  /** Custom form controls available to component, document-meta, and asset-metadata schemas, merged with the built-in `blocks:*` controls. */
  customControls?: CustomControls
  /** Turns a document link into a URL, for editor affordances that follow one. Defaults to `/<slugPath>`. */
  resolveDocumentHref?: DocumentHrefResolver
  /** Absolute URL of the site's preview route on the editor's own origin; enables Open draft and Open live. */
  previewUrl?: string
}

const WorkspaceConfigContext = createContext<WorkspaceConfigValue | null>(null)

export function useOptionalWorkspaceConfig() {
  return use(WorkspaceConfigContext)
}

export function useWorkspaceConfig() {
  const value = use(WorkspaceConfigContext)
  if (!value) {
    throw new Error(
      'useWorkspaceConfig must be used inside a WorkspaceConfigProvider — pass `schemaRegistry` + `componentRegistry` to <Main>.',
    )
  }
  return value
}

export function WorkspaceConfigProvider({
  value,
  children,
}: {
  value: WorkspaceConfigValue
  children: ReactNode
}) {
  return (
    <WorkspaceConfigContext value={value}>{children}</WorkspaceConfigContext>
  )
}
