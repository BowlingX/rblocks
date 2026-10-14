import { graphql } from '#gql'

export const DocumentVariantFragment = graphql(`
  fragment DocumentVariant on DocumentVariant {
    rowId
    documentId
    displayName
    startAt
    endAt
    orderIndex
    status
  }
`)

export const FetchDocumentVariantsQuery = graphql(`
  query FetchDocumentVariants($documentId: UUID!) {
    documentVariants(condition: { documentId: $documentId }) {
      nodes {
        ...DocumentVariant
      }
    }
  }
`)

export const CreateDocumentVariantMutation = graphql(`
  mutation CreateDocumentVariant(
    $documentId: UUID!
    $displayName: String!
    $variantId: UUID
    $startAt: Datetime
    $endAt: Datetime
    $orderIndex: String
  ) {
    createDocumentVariant(
      input: {
        pDocumentId: $documentId
        pDisplayName: $displayName
        pVariantId: $variantId
        pStartAt: $startAt
        pEndAt: $endAt
        pOrderIndex: $orderIndex
      }
    ) {
      result {
        ...DocumentVariant
      }
    }
  }
`)

export const UpdateDocumentVariantSettingsMutation = graphql(`
  mutation UpdateDocumentVariantSettings(
    $variantId: UUID!
    $displayName: String
    $startAt: Datetime
    $endAt: Datetime
    $clearStart: Boolean
    $clearEnd: Boolean
    $orderIndex: String
  ) {
    updateDocumentVariantSettings(
      input: {
        pVariantId: $variantId
        pDisplayName: $displayName
        pStartAt: $startAt
        pEndAt: $endAt
        pClearStart: $clearStart
        pClearEnd: $clearEnd
        pOrderIndex: $orderIndex
      }
    ) {
      result {
        ...DocumentVariant
      }
    }
  }
`)

export const DeleteDocumentVariantMutation = graphql(`
  mutation DeleteDocumentVariant($variantId: UUID!) {
    deleteDocumentVariant(input: { pVariantId: $variantId }) {
      clientMutationId
    }
  }
`)

export const QueueVariantUnpublishMutation = graphql(`
  mutation QueueVariantUnpublish($variantId: UUID!) {
    queueVariantUnpublish(input: { pVariantId: $variantId }) {
      result {
        rowId
      }
    }
  }
`)

export const QueueVariantPublishContentMutation = graphql(`
  mutation QueueVariantPublishContent($variantId: UUID!) {
    queueVariantPublishContent(input: { pVariantId: $variantId }) {
      result {
        rowId
      }
    }
  }
`)

export const DocumentVariantChangedSubscription = graphql(`
  subscription DocumentVariantChanged {
    documentVariantChanged {
      event
      id
      variant {
        rowId
        affectedSlugPaths
        affectedSymbolId
      }
    }
  }
`)

export const DocumentMetaChangedSubscription = graphql(`
  subscription DocumentMetaChanged {
    documentMetaChanged {
      documentId
    }
  }
`)

export const ContentPublishingAssetsQuery = graphql(`
  query ContentPublishingAssets($assetIds: [UUID!]!) {
    variantsPublishingAssets(pAssetIds: $assetIds) {
      nodes {
        rowId
        affectedSlugPaths
        affectedSymbolId
      }
    }
    collectionsPublishingAssets(pAssetIds: $assetIds) {
      nodes {
        name
      }
    }
  }
`)

export const DocumentVariantChangedForDocumentSubscription = graphql(`
  subscription DocumentVariantChangedForDocument($documentId: UUID!) {
    documentVariantChangedForDocument(documentId: $documentId) {
      event
      id
      variant {
        ...DocumentVariant
      }
    }
  }
`)
