import type { DocumentTypeRegistry } from '#schema/document.js'

import { referenceKeys } from '#fields/reference/targets.js'

import { withinKeys } from '../collections/expand.js'
import { identifyingRead } from '../identifying-read.js'

const KEYS = new Set(['$id', '$slugPath'])

const BESIDE = new Set(['$type'])

/** Whether `read` names one page by `$id` or `$slugPath`, with at most `$type` besides. */
export const identifiesDocument = (read: { where?: object | null }) =>
  identifyingRead(read.where, KEYS, BESIDE)

/** Names of the tree collections whose `within` conditions on meta references a read depends on. */
export function withinCollections(
  documentTypes: DocumentTypeRegistry,
  where: object | null | undefined,
) {
  const keys = withinKeys(where)
  if (keys.length === 0) return []
  return [
    ...new Set(
      Object.values(documentTypes).flatMap(({ meta }) => {
        const targets = referenceKeys(meta)
        return keys.flatMap((key) => {
          const target = targets.get(key)?.target
          return typeof target === 'object' && target ? [target.name] : []
        })
      }),
    ),
  ]
}
