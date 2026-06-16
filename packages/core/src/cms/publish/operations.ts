import { graphql } from '#gql'

// documentSource / symbolSource are spread per-variant because the
// interface-level field declaration doesn't dispatch to the per-variant
// SQL plans (publish_operation_document_source / _symbol_source) in
// polymorphic v5 — the spread duplication is the price.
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
        publish {
          status
          ...PublishWithOps
        }
      }
    }
  }
`)

// Drives server-side cache invalidation in instrumentation.ts. We unmask the
// applied ops, walk to documentSource.slugPath / variant.document.documentTrees
// to derive `affectedSlugs` and `affectedVariants`. Delete and move ops also
// emit the pre-apply path via `previousSlugPath` / `deletedNode.slugPath` so
// the previously cached URL gets invalidated even after the row is gone or
// has shifted underneath a new parent. Render-time breadcrumb tagging then
// fans the invalidation out to every cached descendant of the affected node.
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
      variant {
        rowId
        document {
          rowId
          documentTrees {
            nodes {
              slugPath
            }
          }
        }
      }
    }
    ... on PublishOperationUnpublish {
      variant {
        rowId
        document {
          rowId
          documentTrees {
            nodes {
              slugPath
            }
          }
        }
      }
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
