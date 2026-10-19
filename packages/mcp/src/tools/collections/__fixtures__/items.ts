import type { CollectionRegistry } from '@rblocks/core/schema'

import type { RecordingClient } from '#tools/__fixtures__/tool-harness.js'
import type { CollectionToolsContext } from '#tools/collections/context.js'

import { projectCollectionRegistry } from '#registry/collections.js'
import { STAMPS } from '#tools/__fixtures__/stamps.js'

export const itemState = <T extends object>(overrides: T) => ({
  revision: 3,
  status: 'draft',
  publishedAt: null,
  deletedAt: null,
  liveData: null,
  ...STAMPS,
  ...overrides,
})

/** A fresh tool context per call, answered by the client of the running test. */
export function collectionContext(
  registry: CollectionRegistry,
  client: () => RecordingClient,
) {
  const collections = projectCollectionRegistry(registry)
  return (): CollectionToolsContext => ({
    gql: client().gql,
    collections,
    registry,
  })
}
