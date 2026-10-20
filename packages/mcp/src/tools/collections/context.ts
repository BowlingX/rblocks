import type { CollectionRegistry } from '@rblocks/core/schema'

import { createCollectionClient } from '@rblocks/core/content'

import type { FieldResolver } from '#edit/field-resolutions.js'
import type { CollectionDescriptor } from '#registry/collections.js'

import { issueLines } from '#edit/issue-lines.js'

export interface CollectionToolsContext extends FieldResolver {
  collections: readonly CollectionDescriptor[]
  /** The live collection schemas, keyed by name. */
  registry: CollectionRegistry
}

export interface InvalidItem {
  id: string
  issues: string
}

/** The core client of one collection over the caller's GraphQL client, collecting stored items that no longer fit. */
export function collectionClient(
  ctx: CollectionToolsContext,
  name: string,
  { live = false } = {},
) {
  const invalid: InvalidItem[] = []
  const client = createCollectionClient(
    ctx.registry[name]!,
    { request: ctx.gql },
    {
      drafts: !live,
      collections: ctx.registry,
      onInvalidItem: (id, error) => {
        invalid.push({ id, issues: issueLines(error.issues).join('\n') })
      },
    },
  )
  return { client, invalid }
}
