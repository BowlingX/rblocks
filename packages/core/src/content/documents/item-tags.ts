import { isPlainObject } from 'es-toolkit'

import type { DocumentTypeRegistry } from '#schema/document.js'

import { referenceKeys } from '#fields/reference/targets.js'

import { withinKeys } from '../collections/expand.js'
import { identifyingRead } from '../identifying-read.js'

const KEYS = new Set(['$id', '$slugPath'])

const BESIDE = new Set(['$type'])

/** Whether `read` names one page by `$id` or `$slugPath`, with at most `$type` besides. */
export const identifiesDocument = (read: { where?: object | null }) =>
  identifyingRead(read.where, KEYS, BESIDE)

function singleType(where: Record<string, unknown>) {
  const type = where['$type']
  if (typeof type === 'string') return type
  if (!isPlainObject(type)) return null
  if (typeof type['eq'] === 'string') return type['eq']
  const listed = type['in']
  return Array.isArray(listed) &&
    listed.length === 1 &&
    typeof listed[0] === 'string'
    ? listed[0]
    : null
}

/** Names of the tree collections whose `within` conditions on meta references a read depends on. */
export function withinCollections(
  documentTypes: DocumentTypeRegistry,
  where: object | null | undefined,
) {
  if (!isPlainObject(where)) return []
  const type = singleType(where)
  const meta =
    type && Object.hasOwn(documentTypes, type)
      ? documentTypes[type]!.meta
      : null
  if (!meta) return []
  const targets = referenceKeys(meta)
  return [
    ...new Set(
      withinKeys(where).flatMap((key) => {
        const target = targets.get(key)?.target
        return typeof target === 'object' && target ? [target.name] : []
      }),
    ),
  ]
}
