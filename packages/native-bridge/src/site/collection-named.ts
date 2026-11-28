import type { CollectionRegistry } from '@rblocks/core/schema'

import { ownValue } from '@rblocks/core/internal/utils/own-value.js'

import { BridgeError } from '#transport'

/** The collection `name` in `collections`; fails with `not_found` for one the site lacks. */
export function collectionNamed(
  collections: CollectionRegistry | undefined,
  name: string,
) {
  const collection = collections && ownValue(collections, name)
  if (!collection) {
    throw new BridgeError({
      code: 'not_found',
      message: `No collection ${name}`,
    })
  }
  return collection
}
