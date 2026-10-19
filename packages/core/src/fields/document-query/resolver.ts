import type { NamedResolver } from '#cms/external-data/types.js'
import type { VariantContext } from '#cms/static/variant-context.js'
import type { DocumentQuery } from '#content/documents/page-reader.js'
import type { DocumentItem, DocumentMetas } from '#content/documents/types.js'

import {
  type PropsResolverConfig,
  resolveDocumentItems,
} from '#cms/static/resolve-props.js'
import { createDocumentBatchReader } from '#content/documents/batch.js'
import { type ContentSource, withSignal } from '#content/source.js'
import {
  DOCUMENTS_RESOLVER_NAME,
  type DocumentTypeRegistry,
} from '#schema/document.js'
import { canonicalJson } from '#utils/canonical-json'
import { isUuid } from '#utils/uuid'

import {
  createListResolver,
  editableConditions,
  editableOrder,
  type Failed,
  linkedId,
  type ReadSettled,
} from '../list-field/resolver.js'
import { treeKeysOf } from '../reference/targets.js'
import { type DocumentListConfig, editableOf } from './config.js'

type Item = DocumentItem<DocumentMetas>

export interface DocumentResolverOptions {
  documentTypes: () => DocumentTypeRegistry
  /** Settles each query on its own, so a failure fails only its fields. */
  read: ReadSettled<DocumentQuery, Item>
  props: Omit<PropsResolverConfig, 'cachedResolve'>
  /** Admits only configs of declared fields, since anyone can call the resolve action. */
  declared: (config: DocumentListConfig) => boolean
}

interface Request {
  config: DocumentListConfig
  owner: DocumentTypeRegistry
  resolve: readonly string[]
  query: DocumentQuery
  key: string
}

function structure(
  config: DocumentListConfig,
  parent: string | null,
  stored: Record<string, unknown>,
) {
  const below = config.editable.descendants && stored['descendants'] === true
  if (parent === null) return below ? {} : { $parent: null }
  return below ? { $within: parent, $id: { ne: parent } } : { $parent: parent }
}

function listQuery(
  config: DocumentListConfig,
  documentTypes: DocumentTypeRegistry,
  stored: Record<string, unknown>,
): DocumentQuery | Failed {
  const type =
    config.types.find((candidate) => candidate === stored['type']) ??
    config.types[0]!
  const meta = documentTypes[type]?.meta
  if (!meta) return { error: `The app defines no document type "${type}"` }
  const parent = linkedId(stored['parent']) ?? null
  const own = editableOf(config, type)
  return {
    fields: config.fields,
    expand: config.expand,
    where: {
      ...config.where,
      $type: type,
      ...(config.editable.parent && structure(config, parent, stored)),
      ...editableConditions(own.where, treeKeysOf(meta, own.where), stored),
    },
    ...editableOrder(config, own.orderBy, stored),
    after: isUuid(stored['after']) ? stored['after'] : undefined,
  }
}

/** Resolves `documentQuery` fields, reading each distinct query once per batch. */
export function createDocumentResolver(
  options: DocumentResolverOptions,
): NamedResolver {
  return createListResolver<
    DocumentListConfig,
    DocumentQuery,
    DocumentTypeRegistry,
    Request,
    Item
  >({
    name: DOCUMENTS_RESOLVER_NAME,
    label: 'document',
    isConfig: (config) => Array.isArray(config['types']),
    declared: options.declared,
    requestOf: (config, stored) => {
      const documentTypes = options.documentTypes()
      const query = listQuery(config, documentTypes, stored)
      if ('error' in query) return query
      return {
        config,
        owner: documentTypes,
        resolve: config.resolve,
        query,
        key: canonicalJson(query),
      }
    },
    read: options.read,
    props: options.props,
    resolveItems: resolveDocumentItems,
  })
}

/** The editor's documents resolver, reading with the editor's session; `context` picks each page's variant, e.g. pinning the open one, and `declared` defaults to every config. */
export function createEditorDocumentResolver({
  documentTypes,
  source,
  props,
  drafts = true,
  context,
  declared = () => true,
}: {
  documentTypes: DocumentTypeRegistry
  source: ContentSource
  props: Omit<PropsResolverConfig, 'cachedResolve'>
  drafts?: boolean
  context?: VariantContext
  declared?: DocumentResolverOptions['declared']
}) {
  return createDocumentResolver({
    documentTypes: () => documentTypes,
    read: (queries, { signal }) =>
      createDocumentBatchReader(withSignal(source, signal), documentTypes, {
        drafts,
      })(queries.map((query) => ({ ...query, context }))),
    props,
    declared,
  })
}
