import { extendSchema, gql } from 'postgraphile/utils'

import { itemsBatchPlans } from '../items-batch.js'

/** `documentItemsBatch`: several `documentItemsList` reads in one SQL statement, answered in query order. */
export const DocumentItemsBatchPlugin = extendSchema(
  (build) => ({
    typeDefs: gql`
      """
      One read of \`documentItemsBatch\`, with the arguments of \`documentItemsList\`.
      """
      input DocumentItemsRead {
        context: DocumentVariantContextInput
        filter: JSON
        sort: String
        desc: Boolean
        after: UUID
        first: Int
        offset: Int
        fields: [String!]
      }

      """
      The page one query of \`documentItemsBatch\` reads.
      """
      type DocumentItemsBatchEntry {
        items: [DocumentItem]!
      }

      extend type Query {
        """
        Pages of up to 100 document queries, read like \`documentItemsList\` in one statement and returned in query order; live pages with \`published\`.
        """
        documentItemsBatch(
          queries: [DocumentItemsRead!]!
          published: Boolean
        ): [DocumentItemsBatchEntry!]!
      }
    `,
    objects: itemsBatchPlans(build, {
      resource: 'document_items',
      field: 'documentItemsBatch',
      entry: 'DocumentItemsBatchEntry',
      tooMany: 'Too many document queries',
      args: [
        'context',
        'filter',
        'sort',
        'desc',
        'after',
        'first',
        'offset',
        'fields',
      ],
    }),
  }),
  'DocumentItemsBatchPlugin',
)
