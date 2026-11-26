import { gql } from 'postgraphile/utils'

export const subscriptionsTypeDefs = gql`
  type DocumentTreeChangedPayload {
    event: String!
    id: UUID
    row: DocumentTree
  }
  type SymbolTreeChangedPayload {
    event: String!
    id: UUID
    row: SymbolTree
  }
  type TemplateTreeChangedPayload {
    event: String!
    id: UUID
    row: TemplateTree
  }
  type PublishChangedPayload {
    event: String!
    id: UUID
    publish: Publish
  }
  type PublishOperationChangedPayload {
    event: String!
    id: UUID
    publish: Publish
    affectsVariantOps: Boolean!
    """
    The collection whose item the changed operation targets; null for operations on other trees.
    """
    affectedCollection: String
  }
  type DocumentVariantChangedPayload {
    event: String!
    id: UUID
    variant: DocumentVariant
  }
  type DocumentContentRestoredPayload {
    event: String!
    id: UUID
    variant: DocumentVariant
  }
  type AssetChangedPayload {
    event: String!
    id: UUID
    asset: Asset
  }
  type AssetTreeChangedPayload {
    event: String!
    id: UUID
    row: AssetTree
  }
  type DocumentMetaChangedPayload {
    documentId: UUID!
    variantId: UUID!
    """
    The document type of the changed meta.
    """
    type: String
  }
  type DocumentIndexChangedPayload {
    """
    \`reindex\` after document meta was reindexed.
    """
    event: String!
  }
  type CollectionChangedPayload {
    """
    \`changed\` after writes that change live reads, \`draft\` after writes of a publishable collection, which change only its drafts until published, \`reindex\` after the collection was reindexed.
    """
    event: String!
    id: UUID
    collection: Collection
    """
    The changed items; null after a reindex, when more than 100 items changed, or when \`collection\` is null.
    """
    itemIds: [UUID!]
  }
  type SiteSchemaChangedPayload {
    """
    The revision the app synced its schemas with, or \`spec:\` and a hash of the index spec when it reported none.
    """
    revision: String!
  }

  extend type Subscription {
    """
    Event stream for document_tree rows (insert/update/delete).
    """
    documentTreeChanged: DocumentTreeChangedPayload

    """
    Event stream for symbol_tree rows (insert/update/delete).
    """
    symbolTreeChanged: SymbolTreeChangedPayload

    """
    Event stream for template_tree rows (insert/update/delete).
    """
    templateTreeChanged: TemplateTreeChangedPayload

    """
    Event stream for publish status changes.
    """
    publishChanged: PublishChangedPayload

    """
    Announces changed publish operations once per publish and transaction.
    Content syncs of a pending draft op are not announced.
    """
    publishOperationChanged: PublishOperationChangedPayload

    """
    Global event stream for document_variant lifecycle (create / update /
    delete).
    """
    documentVariantChanged: DocumentVariantChangedPayload

    """
    Event stream for document_variant lifecycle scoped to a single
    document.
    """
    documentVariantChangedForDocument(
      documentId: UUID!
    ): DocumentVariantChangedPayload

    """
    Signal that a content restore landed for a document.
    """
    documentContentRestored(documentId: UUID!): DocumentContentRestoredPayload

    """
    Event stream for asset rows (insert/update/delete). With content_read_published alone only updates of assets placed in published content arrive, and the asset field is null.
    """
    assetChanged: AssetChangedPayload

    """
    Event stream for a single asset, scoped by id.
    """
    assetChangedById(assetId: UUID!): AssetChangedPayload

    """
    Event stream for asset_tree rows (insert/update/delete).
    """
    assetTreeChanged: AssetTreeChangedPayload

    """
    Changes of a collection, one event per write statement: every item write, as \`draft\` in a publishable collection, whose live changes come through \`publishChanged\`, and every reindex. \`collection\` is null for collections the session may not read.
    """
    collectionChanged: CollectionChangedPayload

    """
    Signal that an app synced schemas that differ from the last synced ones, so clients holding the site's schemas load them again.
    """
    siteSchemaChanged: SiteSchemaChangedPayload

    """
    Signal that document meta was reindexed after the indexed meta fields changed, so reads filtering or sorting by meta may have changed.
    """
    documentIndexChanged: DocumentIndexChangedPayload

    """
    Draft meta changes of document variants, sent once a change is saved (editor changes a few seconds after the last edit), so draft document lists can read them again.
    """
    documentMetaChanged: DocumentMetaChangedPayload
  }
`
