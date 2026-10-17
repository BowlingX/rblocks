import { lambda } from 'postgraphile/grafast'
import { extendSchema, gql } from 'postgraphile/utils'

const EMPTY_TREE_CHANGES = Object.freeze({
  add: [],
  move: [],
  renameSlug: [],
  updateMetadata: [],
  delete: [],
})

export const AuditPublishDetailPlugin = extendSchema(
  () => ({
    typeDefs: gql`
      """
      A single tree-shape change captured in a publish (rename, move, etc).
      """
      type AuditTreeChange {
        targetId: UUID!
        tree: PublishTreeKind!
        newSlug: String
      }

      """
      Per-op breakdown of tree changes that landed in a publish.
      """
      type AuditTreeChanges {
        add: [AuditTreeChange!]!
        move: [AuditTreeChange!]!
        renameSlug: [AuditTreeChange!]!
        updateMetadata: [AuditTreeChange!]!
        delete: [AuditTreeChange!]!
      }

      extend type AuditPublishDetail {
        """
        Per-op breakdown of tree changes that landed in this publish.
        """
        treeChangesDetail: AuditTreeChanges
      }
    `,
    objects: {
      AuditPublishDetail: {
        plans: {
          treeChangesDetail($detail) {
            return lambda($detail.get('tree_changes'), (raw) =>
              raw && typeof raw === 'object' ? raw : EMPTY_TREE_CHANGES,
            )
          },
        },
      },
    },
  }),
  'AuditPublishDetailPlugin',
)
