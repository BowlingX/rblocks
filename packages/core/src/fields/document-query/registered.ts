import type { DocumentTypeRegistry } from '#schema/document.js'

import { externalFieldsOf } from '#cms/external-data/scope.js'
import { DOCUMENTS_RESOLVER_NAME } from '#schema/document.js'

import type { DocumentListConfig } from './config.js'

function metaKeys(
  { fields, resolve, editable }: DocumentListConfig,
  type: string,
) {
  const own = editable.types[type]
  return [
    ...(fields ?? []),
    ...resolve,
    ...(own?.where ?? []),
    ...(own?.orderBy ?? []).filter((key) => !key.startsWith('$')),
  ]
}

/** Problems of document fields in `schemas` naming types or meta fields the app's document types lack. */
export function documentFieldProblems(
  schemas: Iterable<object>,
  documentTypes: DocumentTypeRegistry,
) {
  return [...schemas].flatMap((schema) =>
    externalFieldsOf(schema as never)
      .filter(({ resolver }) => resolver === DOCUMENTS_RESOLVER_NAME)
      .flatMap(({ resolverConfig }) => {
        const config = resolverConfig as DocumentListConfig
        return config.types.flatMap((type) => {
          const shape = Object.hasOwn(documentTypes, type)
            ? documentTypes[type]!.meta.shape
            : null
          if (!shape) return [`document type "${type}" is not registered.`]
          return metaKeys(config, type)
            .filter((key) => !(key in shape))
            .map((key) => `document type "${type}" has no meta field "${key}".`)
        })
      }),
  )
}
