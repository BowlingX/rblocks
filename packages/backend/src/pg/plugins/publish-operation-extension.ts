import { lambda } from 'postgraphile/grafast'
import { extendSchema, gql } from 'postgraphile/utils'

interface PayloadShape {
  new_slug?: string
  new_parent_id?: string | null
  new_order_index?: string
  parent_id?: string | null
  slug?: string | null
  name?: string
  type?: string | null
  node_type?: string
  order_index?: string
  document_id?: string | null
  collection?: string
  title?: string | null
}

function pluck<K extends keyof PayloadShape>(key: K) {
  return (raw: unknown) => {
    if (!raw || typeof raw !== 'object') return null
    return (raw as PayloadShape)[key] ?? null
  }
}

interface PayloadSource {
  get: (key: 'payload') => Parameters<typeof lambda>[0]
}

/** Field plans reading one payload key each, by their GraphQL field name. */
function payloadPlans(fields: Record<string, keyof PayloadShape>) {
  return Object.fromEntries(
    Object.entries(fields).map(([field, key]) => [
      field,
      ($op: PayloadSource) => lambda($op.get('payload'), pluck(key)),
    ]),
  )
}

const COLLECTION_ITEM_OP_TYPES = [
  'PublishOperationPublishContent',
  'PublishOperationUnpublish',
  'PublishOperationDelete',
]

const collectionItemPlans = payloadPlans({
  collectionName: 'collection',
  itemTitle: 'title',
})

/** Typed per-op fields derived from the hidden `payload` jsonb. */
export const PublishOperationExtensionPlugin = extendSchema(
  () => ({
    typeDefs: gql`
      extend type PublishOperationRenameSlug {
        newSlug: String!
      }

      extend type PublishOperationMove {
        newParentId: UUID
        newOrderIndex: String!
      }

      extend type PublishOperationAdd {
        parentId: UUID
        slug: String
        name: String!
        type: String
        nodeType: String!
        orderIndex: String!
        documentId: UUID
      }

      extend type PublishOperationUpdateMetadata {
        name: String!
        type: String
      }

      ${COLLECTION_ITEM_OP_TYPES.map(
        (type) => `
          extend type ${type} {
            "The collection of a collection item operation. Null for document and symbol operations."
            collectionName: String
            "The item title when the operation was queued. Null for document and symbol operations."
            itemTitle: String
          }
        `,
      ).join('')}
    `,
    objects: {
      PublishOperationRenameSlug: {
        plans: payloadPlans({ newSlug: 'new_slug' }),
      },
      PublishOperationMove: {
        plans: payloadPlans({
          newParentId: 'new_parent_id',
          newOrderIndex: 'new_order_index',
        }),
      },
      PublishOperationAdd: {
        plans: payloadPlans({
          parentId: 'parent_id',
          slug: 'slug',
          name: 'name',
          type: 'type',
          nodeType: 'node_type',
          orderIndex: 'order_index',
          documentId: 'document_id',
        }),
      },
      PublishOperationUpdateMetadata: {
        plans: payloadPlans({ name: 'name', type: 'type' }),
      },
      ...Object.fromEntries(
        COLLECTION_ITEM_OP_TYPES.map((type) => [
          type,
          { plans: collectionItemPlans },
        ]),
      ),
    },
  }),
  'PublishOperationExtensionPlugin',
)
