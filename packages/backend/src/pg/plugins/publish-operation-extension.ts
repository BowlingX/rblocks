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
}

function pluck<K extends keyof PayloadShape>(key: K) {
  return (raw: unknown): PayloadShape[K] | null => {
    if (!raw || typeof raw !== 'object') return null
    return (raw as PayloadShape)[key] ?? null
  }
}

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
    `,
    objects: {
      PublishOperationRenameSlug: {
        plans: {
          newSlug($op) {
            return lambda($op.get('payload'), pluck('new_slug'))
          },
        },
      },
      PublishOperationMove: {
        plans: {
          newParentId($op) {
            return lambda($op.get('payload'), pluck('new_parent_id'))
          },
          newOrderIndex($op) {
            return lambda($op.get('payload'), pluck('new_order_index'))
          },
        },
      },
      PublishOperationAdd: {
        plans: {
          parentId($op) {
            return lambda($op.get('payload'), pluck('parent_id'))
          },
          slug($op) {
            return lambda($op.get('payload'), pluck('slug'))
          },
          name($op) {
            return lambda($op.get('payload'), pluck('name'))
          },
          type($op) {
            return lambda($op.get('payload'), pluck('type'))
          },
          nodeType($op) {
            return lambda($op.get('payload'), pluck('node_type'))
          },
          orderIndex($op) {
            return lambda($op.get('payload'), pluck('order_index'))
          },
          documentId($op) {
            return lambda($op.get('payload'), pluck('document_id'))
          },
        },
      },
      PublishOperationUpdateMetadata: {
        plans: {
          name($op) {
            return lambda($op.get('payload'), pluck('name'))
          },
          type($op) {
            return lambda($op.get('payload'), pluck('type'))
          },
        },
      },
    },
  }),
  'PublishOperationExtensionPlugin',
)
