import type { PgClient } from 'postgraphile/@dataplan/pg'

import { sideEffectWithPgClientTransaction } from 'postgraphile/@dataplan/pg'
import { access, type Step } from 'postgraphile/grafast'
import { extendSchema, gql } from 'postgraphile/utils'

import type { TypedFieldArgs } from '#pg/types.js'

import { importItems, patchItem, upsertItem } from './write-items.js'

const typeDefs = gql`
  input PatchCollectionItemInput {
    collection: String!
    id: UUID!
    """
    Values of the fields to change.
    """
    data: JSON!
    """
    Top-level fields to replace, default the keys of \`data\`; a named field \`data\` lacks is removed.
    """
    fields: [String!]
    """
    Refuses the patch when the item moved past this revision; null patches the current draft.
    """
    revision: Int
  }

  input UpsertCollectionItemInput {
    collection: String!
    """
    A unique indexed field, dot-separated when nested.
    """
    key: String!
    """
    The whole item; an item holding its key gets only the fields \`fields\` names.
    """
    data: JSON!
    """
    Top-level fields a matched item takes from \`data\`, default the keys of \`data\`.
    """
    fields: [String!]
  }

  input ImportCollectionItemsInput {
    collection: String!
    """
    Up to 10,000 item data objects or, with \`upsert\`, \`{ data, fields }\` entries.
    """
    items: JSON!
    """
    A unique indexed field: items whose key another item holds patch that item.
    """
    upsert: String
  }

  type CollectionItemWritePayload {
    """
    The written item; null when the token may not read it, as with \`content_write\` alone. Its draft fields need \`content_read\`.
    """
    result: CollectionItem
    """
    Id of the written item.
    """
    id: UUID!
    """
    Revision of the written item after the write.
    """
    revision: Int!
    """
    Whether the write added the item.
    """
    created: Boolean!
  }

  type ImportCollectionItemsPayload {
    """
    The written item of each input, in order.
    """
    ids: [UUID!]!
    created: Int!
    updated: Int!
    """
    Matched items whose data the import left as it was.
    """
    unchanged: Int!
  }

  extend type Mutation {
    """
    Replaces top-level fields of an item's draft, keeping the others, and validates the merged item. In publishable collections the change is queued in the draft publish. Needs \`content_write\`.
    """
    patchCollectionItem(
      input: PatchCollectionItemInput!
    ): CollectionItemWritePayload
    """
    Creates an item or patches the one holding its value of the unique field \`key\`, in its draft or live data. Needs \`content_write\`.
    """
    upsertCollectionItem(
      input: UpsertCollectionItemInput!
    ): CollectionItemWritePayload
    """
    Adds up to 10,000 items in order, validated and written all or nothing; with \`upsert\`, items whose key another item holds patch it instead. Needs \`content_write\`.
    """
    importCollectionItems(
      input: ImportCollectionItemsInput!
    ): ImportCollectionItemsPayload
  }
`

/** Patches, upserts and imports collection items with the merge, validation and write in one transaction. */
export const CollectionWritesPlugin = extendSchema((build) => {
  const item = build.input.pgRegistry.pgResources['collection_item']
  if (!item) throw new Error('pgResource missing for collection_item')

  const inTransaction =
    <TIn, TOut>(run: (client: PgClient, input: TIn) => Promise<TOut>) =>
    (_$root: Step, fieldArgs: TypedFieldArgs<{ input: TIn }>) =>
      sideEffectWithPgClientTransaction(
        item.executor,
        fieldArgs.getRaw('input'),
        run,
      )

  return {
    typeDefs,
    objects: {
      CollectionItemWritePayload: {
        plans: {
          result($payload: Step<{ id: string }>) {
            return item.get({ id: access($payload, 'id') })
          },
        },
      },
      Mutation: {
        plans: {
          patchCollectionItem: inTransaction(patchItem),
          upsertCollectionItem: inTransaction(upsertItem),
          importCollectionItems: inTransaction(importItems),
        },
      },
    },
  }
})
