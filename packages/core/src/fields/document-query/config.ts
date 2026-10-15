import type { DocumentTypeRegistry } from '#schema/document.js'

import { withinKeys } from '#content/collections/expand.js'

import { referenceKeys } from '../reference/targets.js'

const NO_EDITABLE = { where: [], orderBy: [] }

/** The filters and orders editors may change for one listed type. */
export const editableOf = (config: DocumentListConfig, type: string) =>
  Object.hasOwn(config.editable.types, type)
    ? config.editable.types[type]!
    : NO_EDITABLE

/** Names of the tree collections a list's `within` conditions on meta references depend on, fixed or editable. */
export function listedCollections(
  config: DocumentListConfig,
  documentTypes: DocumentTypeRegistry,
) {
  const fixed = withinKeys(config.where)
  return config.types.flatMap((type) => {
    const meta = Object.hasOwn(documentTypes, type)
      ? documentTypes[type]!.meta
      : null
    if (!meta) return []
    const targets = referenceKeys(meta)
    return [...fixed, ...editableOf(config, type).where].flatMap((key) => {
      const target = targets.get(key)?.target
      return typeof target === 'object' && target?.parentField
        ? [target.name]
        : []
    })
  })
}

/** What resolves a `documentQuery` field: the read and what editors may change per listed type. */
export interface DocumentListConfig {
  types: string[]
  fields: string[] | null
  expand: '$ancestors'[]
  resolve: string[]
  where: Record<string, unknown> | null
  orderBy: string | null
  direction: 'asc' | 'desc'
  first: number
  editable: {
    parent: boolean
    descendants: boolean
    direction: boolean
    firstMax: number | null
    types: Record<string, { where: string[]; orderBy: string[] }>
  }
}
