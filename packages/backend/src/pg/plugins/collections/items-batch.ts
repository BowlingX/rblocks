import { extendSchema, gql } from 'postgraphile/utils'

import { itemsBatchPlans } from '../items-batch.js'

/** `collectionItemsBatch`: several `collectionItemsList` reads in one SQL statement, answered in query order. */
export const CollectionItemsBatchPlugin = extendSchema(
  (build) => ({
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
          published: Boolean! = false
        ): [CollectionItemsBatchEntry!]!
      }
    `,
    objects: itemsBatchPlans(build, {
      resource: 'collection_items',
      field: 'collectionItemsBatch',
      entry: 'CollectionItemsBatchEntry',
      tooMany: 'Too many collection queries',
      args: [
        'collection',
        'filter',
        'sort',
        'desc',
        'search',
        'after',
        'first',
        'offset',
      ],
    }),
  }),
  'CollectionItemsBatchPlugin',
)
