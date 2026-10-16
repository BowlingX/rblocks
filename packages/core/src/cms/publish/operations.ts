import { graphql } from '#gql'

export const PublishOpFragment = graphql(`
  fragment PublishOp on PublishOperation {
    rowId
    tree
    operation
    targetId
    status
    errorReason
    createdAt
    ... on PublishOperationAdd {
      createdByUser {
        name
        image
        kind
      }
      documentSource {
        __typename
        rowId
        ... on DocumentFolder {
          name
          slug
        }
        ... on PageNode {
          name
          slug
          slugPath
        }
      }
      symbolSource {
        __typename
        rowId
        slug
        slugPath
        ... on SymbolFolder {
          name
        }
        ... on Symbol {
          name
        }
      }
      addedName: name
      addedSlug: slug
      addedNodeType: nodeType
    }
    ... on PublishOperationMove {
      createdByUser {
        name
        image
        kind
      }
      documentSource {
        __typename
        rowId
        ... on DocumentFolder {
          name
          slug
        }
        ... on PageNode {
          name
          slug
          slugPath
        }
      }
      symbolSource {
        __typename
        rowId
        slug
        slugPath
        ... on SymbolFolder {
          name
        }
        ... on Symbol {
          name
        }
      }
      newParentId
      newOrderIndex
    }
    ... on PublishOperationRenameSlug {
      createdByUser {
        name
        image
        kind
      }
      documentSource {
        __typename
        rowId
        ... on DocumentFolder {
          name
          slug
        }
        ... on PageNode {
          name
          slug
          slugPath
        }
      }
      symbolSource {
        __typename
        rowId
        slug
        slugPath
        ... on SymbolFolder {
          name
        }
        ... on Symbol {
          name
        }
      }
      newSlug
    }
    ... on PublishOperationUpdateMetadata {
      createdByUser {
        name
        image
        kind
      }
      documentSource {
        __typename
        rowId
        ... on DocumentFolder {
          name
          slug
        }
        ... on PageNode {
          name
          slug
          slugPath
        }
      }
      symbolSource {
        __typename
        rowId
        slug
        slugPath
        ... on SymbolFolder {
          name
        }
        ... on Symbol {
          name
        }
      }
      updatedName: name
      updatedType: type
    }
    ... on PublishOperationDelete {
      createdByUser {
        name
        image
        kind
      }
      collectionName
      itemTitle
      deletedNode {
        rowId
        nodeType
        name
        slug
        slugPath
        documentId
      }
    }
    ... on PublishOperationPublishContent {
      createdByUser {
        name
        image
        kind
      }
      collectionName
      itemTitle
      documentSource {
        __typename
        rowId
        ... on DocumentFolder {
          name
          slug
        }
        ... on PageNode {
          name
          slug
          slugPath
        }
      }
      symbolSource {
        __typename
        rowId
        slug
        slugPath
        ... on SymbolFolder {
          name
        }
        ... on Symbol {
          name
        }
      }
      variant {
        rowId
        displayName
        startAt
        endAt
      }
    }
    ... on PublishOperationUnpublish {
      createdByUser {
        name
        image
        kind
      }
      collectionName
      itemTitle
      documentSource {
        __typename
        rowId
        ... on DocumentFolder {
          name
          slug
        }
        ... on PageNode {
          name
          slug
          slugPath
        }
      }
      symbolSource {
        __typename
        rowId
        slug
        slugPath
        ... on SymbolFolder {
          name
        }
        ... on Symbol {
          name
        }
      }
      variant {
        rowId
        displayName
        startAt
        endAt
      }
    }
  }
`)

export const PublishFragment = graphql(`
  fragment PublishSummary on Publish {
    rowId
    status
    comment
    submittedAt
    appliedAt
    errorReason
    createdAt
  }
`)

export const DraftPublishQuery = graphql(`
  query DraftPublish($first: Int!, $after: Cursor) {
    draftPublish {
      rowId
      ...PublishSummary
      publishOperations(
        condition: { status: pending }
        orderBy: PRIMARY_KEY_ASC
        first: $first
        after: $after
      ) {
        totalCount
        pageInfo {
          hasNextPage
          endCursor
        }
        nodes {
          ...PublishOp
        }
      }
    }
  }
`)

export const PendingVariantOpQuery = graphql(`
  query PendingVariantOp($targetId: UUID!, $operation: PublishOpKind!) {
    draftPublish {
      rowId
      publishOperations(
        condition: {
          targetId: $targetId
          operation: $operation
          status: pending
        }
        first: 1
      ) {
        nodes {
          rowId
        }
      }
    }
  }
`)

export const SubmitPublishMutation = graphql(`
  mutation SubmitPublishUI(
    $publishId: UUID!
    $opIds: [UUID!]
    $excludeOpIds: [UUID!]
    $comment: String
  ) {
    submitPublish(
      input: {
        pPublishId: $publishId
        pOpIds: $opIds
        pExcludeOpIds: $excludeOpIds
        pComment: $comment
      }
    ) {
      result {
        rowId
        submittedAt
        ...PublishSummary
      }
    }
  }
`)

export const LatestSubmittedPublishQuery = graphql(`
  query LatestSubmittedPublish {
    latestSubmittedPublish {
      rowId
      status
      errorReason
      submittedAt
    }
  }
`)

export const PublishChangedSubscription = graphql(`
  subscription PublishChanged {
    publishChanged {
      event
      publish {
        rowId
        status
        errorReason
        submittedAt
      }
    }
  }
`)

export const PublishesFinishedSinceQuery = graphql(`
  query PublishesFinishedSince($since: Datetime!) {
    publishesFinishedSinceList(pSince: $since) {
      rowId
    }
  }
`)

export const PublishOperationChangedSubscription = graphql(`
  subscription PublishOperationChanged {
    publishOperationChanged {
      affectsVariantOps
      affectedCollection
    }
  }
`)

export const HydratePublishQuery = graphql(`
  query HydratePublish($publishId: UUID!) {
    publish(rowId: $publishId) {
      rowId
      affectedTargets {
        slugPaths
        subtreeSlugPaths
        variantIds
        symbolIds
        symbolSlugPaths
        collectionNames
        collectionItemIds
        bulkCollectionNames
        documentsChanged
      }
    }
  }
`)
