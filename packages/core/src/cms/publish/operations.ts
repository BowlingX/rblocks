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
      previousSlugPath
    }
    ... on PublishOperationRenameSlug {
      createdByUser {
        name
        image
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
      previousSlugPath
    }
    ... on PublishOperationUpdateMetadata {
      createdByUser {
        name
        image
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
      previousSlugPath
    }
    ... on PublishOperationDelete {
      createdByUser {
        name
        image
      }
      deletedNode {
        rowId
        nodeType
        name
        slug
        slugPath
        documentId
      }
      previousSlugPath
    }
    ... on PublishOperationPublishContent {
      createdByUser {
        name
        image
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
  fragment PublishWithOps on Publish {
    rowId
    status
    comment
    submittedAt
    appliedAt
    errorReason
    createdAt
    publishOperations(orderBy: PRIMARY_KEY_ASC) {
      nodes {
        ...PublishOp
      }
    }
  }
`)

export const FetchPublishQuery = graphql(`
  query FetchPublish($rowId: UUID!) {
    publish(rowId: $rowId) {
      ...PublishWithOps
    }
  }
`)

export const DraftPublishQuery = graphql(`
  query DraftPublish {
    draftPublish {
      ...PublishWithOps
    }
  }
`)

export const SubmitPublishMutation = graphql(`
  mutation SubmitPublishUI(
    $publishId: UUID!
    $opIds: [UUID!]
    $comment: String
  ) {
    submitPublish(
      input: { pPublishId: $publishId, pOpIds: $opIds, pComment: $comment }
    ) {
      result {
        rowId
        submittedAt
        ...PublishWithOps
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

export const PublishOperationChangedSubscription = graphql(`
  subscription PublishOperationChanged {
    publishOperationChanged {
      event
      operation {
        __typename
        rowId
        status
        publish {
          status
          ...PublishWithOps
        }
      }
    }
  }
`)

export const HydratedPublishFragment = graphql(`
  fragment HydratedPublishOp on PublishOperation {
    __typename
    status
    tree
    ... on PublishOperationAdd {
      documentSource {
        __typename
        ... on PageNode {
          slugPath
        }
      }
    }
    ... on PublishOperationMove {
      documentSource {
        __typename
        ... on PageNode {
          slugPath
        }
      }
      previousSlugPath
    }
    ... on PublishOperationRenameSlug {
      documentSource {
        __typename
        ... on PageNode {
          slugPath
        }
      }
      previousSlugPath
    }
    ... on PublishOperationUpdateMetadata {
      documentSource {
        __typename
        ... on PageNode {
          slugPath
        }
      }
      previousSlugPath
    }
    ... on PublishOperationDelete {
      deletedNode {
        slugPath
      }
    }
    ... on PublishOperationPublishContent {
      targetId
      affectedSlugPaths
      affectedSymbolId
    }
    ... on PublishOperationUnpublish {
      targetId
      affectedSlugPaths
      affectedSymbolId
    }
  }
`)

export const HydratePublishQuery = graphql(`
  query HydratePublish($publishId: UUID!) {
    publish(rowId: $publishId) {
      rowId
      status
      publishOperations(condition: { status: applied }) {
        nodes {
          ...HydratedPublishOp
        }
      }
    }
  }
`)
