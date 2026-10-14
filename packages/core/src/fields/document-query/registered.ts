import { isPlainObject } from 'es-toolkit'

import type { ContentIndexSpec, ValueEntry } from '#cms/index-spec/schema.js'
import type { DocumentTypeRegistry } from '#schema/document.js'

import { externalFieldsOf } from '#cms/external-data/scope.js'
import { DOCUMENTS_RESOLVER_NAME } from '#schema/document.js'

import type { DocumentListConfig } from './config.js'

const metaKeys = (keys: Iterable<string>) =>
  [...keys].filter((key) => !key.startsWith('$'))

function conditionKeys(where: Record<string, unknown> | null) {
  const { $or, $not } = where ?? {}
  const groups = [where, ...(Array.isArray($or) ? $or : []), $not]
  return metaKeys(
    new Set(
      groups.flatMap((group) =>
        isPlainObject(group) ? Object.keys(group) : [],
      ),
    ),
  )
}

function declaredKeys(
  { fields, resolve, where, orderBy, editable }: DocumentListConfig,
  type: string,
) {
  const own = editable.types[type] ?? { where: [], orderBy: [] }
  return {
    read: [...(fields ?? []), ...resolve],
    filtered: [...conditionKeys(where), ...own.where],
    sorted: metaKeys([orderBy ?? '$tree', ...own.orderBy]),
  }
}

const isSortable = (entry: ValueEntry | undefined) =>
  entry !== undefined && !entry.multiple && entry.kind !== 'boolean'

function typeProblems(
  config: DocumentListConfig,
  type: string,
  documentTypes: DocumentTypeRegistry,
  indexSpec: ContentIndexSpec,
) {
  if (!Object.hasOwn(documentTypes, type)) {
    return [`document type "${type}" is not registered.`]
  }
  const { shape } = documentTypes[type]!.meta
  const values = new Map(
    (indexSpec.documents[type]?.values ?? []).map((entry) => [
      entry.key,
      entry,
    ]),
  )
  const { read, filtered, sorted } = declaredKeys(config, type)
  const problem = (what: string, key: string) =>
    `document type "${type}" ${what} "${key}".`
  return [
    ...read
      .filter((key) => !(key in shape))
      .map((key) => problem('has no meta field', key)),
    ...filtered
      .filter((key) => !values.has(key))
      .map((key) => problem('does not index', key)),
    ...sorted
      .filter((key) => !isSortable(values.get(key)))
      .map((key) => problem('cannot sort by', key)),
  ]
}

/** Problems of document fields in `schemas` naming types the app lacks or meta fields its types do not have, index or sort by. */
export function documentFieldProblems(
  schemas: Iterable<object>,
  documentTypes: DocumentTypeRegistry,
  indexSpec: ContentIndexSpec,
) {
  return [...schemas].flatMap((schema) =>
    externalFieldsOf(schema as never)
      .filter(({ resolver }) => resolver === DOCUMENTS_RESOLVER_NAME)
      .flatMap(({ resolverConfig }) => {
        const config = resolverConfig as DocumentListConfig
        return config.types.flatMap((type) =>
          typeProblems(config, type, documentTypes, indexSpec),
        )
      }),
  )
}
