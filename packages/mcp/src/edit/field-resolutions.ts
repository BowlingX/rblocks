import type { LookupTransport } from '@rblocks/core/cms/lookups'

import type { GraphQLClient } from '#graphql/client.js'

import type { LookupResolutions } from './lookup-values.js'
import type { FieldWrite } from './reference-ids.js'
import type { ResolvedAsset } from './resolve-assets.js'
import type { ItemResolutions } from './resolve-items.js'
import type { ResolvedLink } from './resolve-links.js'

import { fetchLookupResolutions } from './lookup-values.js'
import { referenceIdsOf } from './reference-ids.js'
import { embeddedAssetIds, fetchAssets } from './resolve-assets.js'
import { fetchItems } from './resolve-items.js'
import { embeddedLinkRowIds, fetchLinkTargets } from './resolve-links.js'

/** The rows and options written field values name, read before anything is written. */
export interface FieldResolutions {
  assets: Map<string, ResolvedAsset>
  links: Map<string, ResolvedLink>
  items: ItemResolutions
  lookups: LookupResolutions
}

export interface FieldResolver {
  gql: GraphQLClient
  /** Checks written lookup values; without it, writing a lookup value is refused. */
  lookup?: LookupTransport
}

/** Everything `writes` reference, plus the assets and pages rich text in `values` embeds, read before anything is written. */
export async function resolveFieldWrites(
  { gql, lookup }: FieldResolver,
  writes: readonly FieldWrite[],
  values: readonly unknown[],
) {
  const referenced = referenceIdsOf(writes)
  const embedded = (scan: (value: unknown) => string[]) =>
    new Set(values.flatMap((value) => scan(value)))
  const [assets, links, items, lookups] = await Promise.all([
    fetchAssets(gql, [...embedded(embeddedAssetIds).union(referenced.assets)]),
    fetchLinkTargets(gql, [
      ...embedded(embeddedLinkRowIds).union(referenced.links),
    ]),
    fetchItems(gql, referenced.items),
    fetchLookupResolutions(lookup, writes),
  ])
  return { assets, links, items, lookups }
}
