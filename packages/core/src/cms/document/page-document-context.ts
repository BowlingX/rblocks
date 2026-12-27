import { ySyncPluginKey } from '@tiptap/y-tiptap'
import * as Y from 'yjs'

import type { DocumentTypeRegistry } from '#schema'

import { type ProxyConfig, Ytree, createYMapProxy } from '#yjs'

import type { NodeValues } from './node-map.js'
import type { SymbolStore } from './symbol-runtime.js'
import type { SchemaRegistry } from './types.js'

import { createNodeFactory } from './node-factory.js'
import { createNodePlacement } from './node-placement.js'
import { resolveRootAllowedTypes } from './reachable-types.js'
import { createReferenceIndex } from './reference-index.js'
import { type TypeConstraint, createSlotRules } from './slot-rules.js'

export interface PageDocumentConfig<TRegistry extends SchemaRegistry> {
  ydoc: Y.Doc
  registry: TRegistry
  /** Document type identifier, written to `meta.type` on first init when not already set. Top-level docs only. */
  type?: string
  /** This document's own id. The room Y.Doc has a random guid, so self-reference checks need the real id. */
  documentId?: string
  /** Enables root `allowedTypes` enforcement for the document's type. Resolved lazily per check, as `meta.type` syncs in asynchronously. */
  documentTypeRegistry?: DocumentTypeRegistry
  symbolStore?: SymbolStore
}

function createLocalSymbolStore(symbols: Y.Map<Y.Doc>): SymbolStore {
  return {
    symbols,
    pageDocs: new Map(),
    readyListeners: new Set(),
    requested: new Set(),
  }
}

function readDocType(meta: Y.Map<unknown>) {
  const value = meta.get('type')
  return typeof value === 'string' ? value : null
}

function createRootConstraintResolver(
  meta: Y.Map<unknown>,
  documentTypeRegistry: DocumentTypeRegistry | undefined,
) {
  let resolvedDocType: string | null = null
  let constraint: TypeConstraint | null = null
  return () => {
    const docType = readDocType(meta)
    if (docType !== resolvedDocType) {
      resolvedDocType = docType
      const allowed = resolveRootAllowedTypes(documentTypeRegistry, docType)
      constraint = allowed
        ? { allowed, where: `at the root of a "${docType}" document` }
        : null
    }
    return constraint
  }
}

/** The Y.Doc maps and rule helpers every page document operation works on. */
export function createPageDocumentContext<TRegistry extends SchemaRegistry>(
  config: PageDocumentConfig<TRegistry>,
) {
  const { ydoc, registry, type: initialType } = config
  const values: NodeValues = ydoc.getMap('values')
  const meta = ydoc.getMap<unknown>('meta')
  if (initialType && !meta.get('type')) {
    meta.set('type', initialType)
  }
  const tree = new Ytree(ydoc.getMap<Y.Map<string>>('structure'), values)
  const resolveRootConstraint = createRootConstraintResolver(
    meta,
    config.documentTypeRegistry,
  )
  const slotRules = createSlotRules(values, registry, {
    rootId: tree.getRootId(),
    resolveRootConstraint,
  })
  const proxyConfig: ProxyConfig = { doc: ydoc }
  const symbolStore =
    config.symbolStore ?? createLocalSymbolStore(ydoc.getMap<Y.Doc>('symbols'))
  const references = createReferenceIndex({ values, meta })
  const undoManager = new Y.UndoManager([tree.structureMap, values, meta], {
    captureTimeout: 500,
    trackedOrigins: new Set([null, ySyncPluginKey]),
  })

  return {
    ydoc,
    registry,
    tree,
    values,
    meta,
    nodes: { tree, values },
    references,
    symbolStore,
    symbols: symbolStore.symbols,
    selfDocumentId: config.documentId ?? ydoc.guid,
    proxyConfig,
    resolveRootConstraint,
    slotRules,
    placement: createNodePlacement(ydoc, tree),
    addNodeInternal: createNodeFactory({ tree, values, registry, slotRules })
      .addNodeInternal,
    undoManager,
    destroy() {
      references.destroy()
      undoManager.destroy()
      tree.destroy()
    },
  }
}

export type PageDocumentContext<TRegistry extends SchemaRegistry> = ReturnType<
  typeof createPageDocumentContext<TRegistry>
>

export function createMetaOps({
  meta,
  proxyConfig,
  resolveRootConstraint,
}: PageDocumentContext<SchemaRegistry>) {
  function getMetaFieldsOrNull() {
    const existing = meta.get('fields')
    return existing instanceof Y.Map ? (existing as Y.Map<unknown>) : null
  }

  return {
    getName() {
      const value = meta.get('name')
      return typeof value === 'string' ? value : null
    },

    setName(name: string) {
      meta.set('name', name)
    },

    getDocType() {
      return readDocType(meta)
    },

    /** Root `allowedTypes` of this document's type as type strings, or null when unrestricted. */
    getRootAllowedTypes() {
      return resolveRootConstraint()?.allowed ?? null
    },

    getMeta() {
      return meta
    },

    getMetaFields() {
      return getMetaFieldsOrNull()
    },

    /** The properties as set so far; null while the document has none. */
    readMetaFields() {
      const fields = getMetaFieldsOrNull()
      return (
        fields && createYMapProxy<Record<string, unknown>>(fields, proxyConfig)
      )
    },

    /** The properties to write, started where the document has none. */
    getMetaFieldsProxy() {
      let fields = getMetaFieldsOrNull()
      if (!fields) {
        fields = new Y.Map<unknown>()
        meta.set('fields', fields)
      }
      return createYMapProxy<Record<string, unknown>>(fields, proxyConfig)
    },
  }
}
