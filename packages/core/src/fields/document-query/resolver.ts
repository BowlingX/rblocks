import { isPlainObject } from 'es-toolkit'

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

import type { DocumentListConfig } from './config.js'

import {
  createListResolver,
  editableConditions,
  editableOrder,
  type Failed,
  linkedId,
  propsShaper,
  type ReadSettled,
} from '../list-field/resolver.js'
import { treeKeysOf } from '../reference/targets.js'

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
  query: DocumentQuery | null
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
  const own = config.editable.types[type] ?? { where: [], orderBy: [] }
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

function declaredConfig(
  config: unknown,
  options: DocumentResolverOptions,
): DocumentListConfig | Failed {
  if (!isPlainObject(config) || !Array.isArray(config['types'])) {
    return { error: 'Not a document field input' }
  }
  const checked = config as unknown as DocumentListConfig
  return options.declared(checked)
    ? checked
    : { error: 'The app declares no such document field' }
}

function requestOf(
  input: unknown,
  options: DocumentResolverOptions,
): Request | Failed {
  const { value, config } = isPlainObject(input) ? input : {}
  const checked = declaredConfig(config, options)
  if ('error' in checked) return checked
  const query = listQuery(
    checked,
    options.documentTypes(),
    isPlainObject(value) ? value : {},
  )
  if ('error' in query) return query
  return { config: checked, query, key: canonicalJson(query) }
}

/** Resolves `documentQuery` fields, reading each distinct query once per batch. */
export function createDocumentResolver(
  options: DocumentResolverOptions,
): NamedResolver {
  return createListResolver<DocumentQuery, Request, Item>({
    name: DOCUMENTS_RESOLVER_NAME,
    requestOf: (input) => requestOf(input, options),
    read: options.read,
    responder: () => {
      const shape = propsShaper(options.props, resolveDocumentItems)
      return async (request, page) => ({
        items: await shape(
          request.key,
          options.documentTypes(),
          page.items,
          request.config.resolve,
        ),
        nextCursor: page.nextCursor,
      })
    },
  })
}

/** The editor's documents resolver, reading with the editor's session; `context` picks each page's variant, e.g. pinning the open one. */
export function createEditorDocumentResolver({
  documentTypes,
  source,
  props,
  drafts = true,
  context,
}: {
  documentTypes: DocumentTypeRegistry
  source: ContentSource
  props: Omit<PropsResolverConfig, 'cachedResolve'>
  drafts?: boolean
  context?: VariantContext
}) {
  return createDocumentResolver({
    documentTypes: () => documentTypes,
    read: (queries, { signal }) =>
      createDocumentBatchReader(withSignal(source, signal), documentTypes, {
        drafts,
      })(queries.map((query) => ({ ...query, context }))),
    props,
    declared: () => true,
  })
}
