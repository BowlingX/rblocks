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

      """
      Per-variant content + metadata diff captured at publish-apply time.
      The before-fields hold the previously-published values (null on a
      doc's first publish); the after-fields are what went live.
      """
      type AuditContentDiff {
        documentId: UUID!
        """
        The published or unpublished variant.
        """
        variantId: UUID!
        """
        Display name of the variant at publish time. Null when the variant was deleted before the audit was written.
        """
        variantName: String
        before: JSON
        after: JSON
        beforeMetadata: JSON
        afterMetadata: JSON
      }

      extend type AuditPublishDetail {
        """
        Per-op breakdown of tree changes that landed in this publish.
        """
        treeChangesDetail: AuditTreeChanges

        """
        Per-variant content + metadata diffs that landed in this publish.
        """
        contentDiffsList: [AuditContentDiff!]!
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
          contentDiffsList($detail) {
            return lambda($detail.get('content_diffs'), (raw) =>
              Array.isArray(raw) ? raw : [],
            )
          },
        },
      },
    },
  }),
  'AuditPublishDetailPlugin',
)
