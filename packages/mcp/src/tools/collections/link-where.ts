import { isPlainObject } from 'es-toolkit'

import type { GraphQLClient } from '#graphql/client.js'
import type { CollectionDescriptor } from '#registry/collections.js'

import { fetchLinkTargets } from '#edit/resolve-links.js'
import { referenceKeys } from '#registry/collections.js'

type Where = Record<string, unknown>

function mapOperand(value: unknown, map: (value: unknown) => unknown) {
  return Array.isArray(value) ? value.map((entry) => map(entry)) : map(value)
}

function mapCondition(value: unknown, map: (value: unknown) => unknown) {
  if (!isPlainObject(value)) return mapOperand(value, map)
  return Object.fromEntries(
    Object.entries(value).map(([op, operand]) => [
      op,
      mapOperand(operand, map),
    ]),
  )
}

function mapLinkValues(
  where: Where,
  keys: ReadonlySet<string>,
  map: (value: unknown) => unknown,
): Where {
  return Object.fromEntries(
    Object.entries(where).map(([key, value]) => {
      if (key === '$or' && Array.isArray(value)) {
        return [
          key,
          value.map((part) =>
            isPlainObject(part) ? mapLinkValues(part, keys, map) : part,
          ),
        ]
      }
      if (key === '$not' && isPlainObject(value)) {
        return [key, mapLinkValues(value, keys, map)]
      }
      return [key, keys.has(key) ? mapCondition(value, map) : value]
    }),
  )
}

/** Page row ids under link keys become the document ids the index holds; other values pass through. */
export async function withLinkDocumentIds(
  gql: GraphQLClient,
  descriptor: CollectionDescriptor,
  where: Where,
) {
  const keys = referenceKeys(
    descriptor.references,
    (reference) => reference.kind === 'link',
  )
  const ids = new Set<string>()
  mapLinkValues(where, keys, (value) => {
    if (typeof value === 'string') ids.add(value)
    return value
  })
  if (ids.size === 0) return where
  const targets = await fetchLinkTargets(gql, [...ids])
  return mapLinkValues(where, keys, (value) =>
    typeof value === 'string'
      ? (targets.get(value)?.documentId ?? value)
      : value,
  )
}
