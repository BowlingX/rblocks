import type { Step } from 'postgraphile/grafast'

import { type PgCodec, TYPES } from 'postgraphile/@dataplan/pg'
import { access, each, object } from 'postgraphile/grafast'
import { extendSchema, gql } from 'postgraphile/utils'

import type { TypedFieldArgs } from '#pg/types.js'

import { cappedList } from './capped-list.js'

const QUERIES_MAX = 100

interface BatchArgs {
  queries: unknown[]
  published?: boolean | null
}

/** `collectionItemsBatch`: several `collectionItemsList` reads in one SQL statement, answered in query order. */
export const CollectionItemsBatchPlugin = extendSchema((build) => {
  const items = build.input.pgRegistry.pgResources['collection_items']
  if (!items) throw new Error('pgResource missing for collection_items')

  return {
    typeDefs: gql`
      """
      One read of \`collectionItemsBatch\`, with the arguments of \`collectionItemsList\`.
      """
      input CollectionItemsRead {
        collection: String!
        filter: JSON
        sort: String
        desc: Boolean
        search: String
        after: UUID
        first: Int
        offset: Int
      }

      """
      The page one query of \`collectionItemsBatch\` reads.
      """
      type CollectionItemsBatchEntry {
        items: [CollectionItem]!
      }

      extend type Query {
        """
        Pages of up to 100 collection queries, read like \`collectionItemsList\` in one statement and returned in query order; live items with \`published\`.
        """
        collectionItemsBatch(
          queries: [CollectionItemsRead!]!
          published: Boolean
        ): [CollectionItemsBatchEntry!]!
      }
    `,
    objects: {
      Query: {
        plans: {
          collectionItemsBatch(
            _$root: Step,
            fieldArgs: TypedFieldArgs<BatchArgs>,
          ) {
            const $queries = cappedList(
              fieldArgs.getRaw('queries'),
              QUERIES_MAX,
              'Too many collection queries',
            )
            const $published = fieldArgs.getRaw('published')
            return each($queries, ($query) =>
              object({ query: $query, published: $published }),
            )
          },
        },
      },
      CollectionItemsBatchEntry: {
        plans: {
          items($entry: Step) {
            const $query = access($entry, 'query')
            const arg = (key: string, pgCodec: PgCodec) => ({
              step: access($query, key),
              pgCodec,
            })
            return items.execute([
              { ...arg('collection', TYPES.text), name: 'p_collection' },
              {
                step: access($entry, 'published'),
                pgCodec: TYPES.boolean,
                name: 'p_published',
              },
              { ...arg('filter', TYPES.jsonb), name: 'p_filter' },
              { ...arg('sort', TYPES.text), name: 'p_sort' },
              { ...arg('desc', TYPES.boolean), name: 'p_desc' },
              { ...arg('search', TYPES.text), name: 'p_search' },
              { ...arg('after', TYPES.uuid), name: 'p_after' },
              { ...arg('first', TYPES.int), name: 'p_first' },
              { ...arg('offset', TYPES.int), name: 'p_offset' },
            ])
          },
        },
      },
    },
  }
}, 'CollectionItemsBatchPlugin')
