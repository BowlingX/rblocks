import { graphql } from '#gql'

export const UsageDocumentFragment = graphql(`
  fragment UsageDocument on Document {
    rowId
    location {
      documentId
      tree
      nodeRowId
      name
      slugPath
    }
  }
`)

export const UsageReferenceFragment = graphql(`
  fragment UsageReference on DocumentVariantRef {
    rowId
    kind
    inDraft
    inPublished
    variant {
      rowId
      displayName
      status
      document {
        ...UsageDocument
      }
    }
    ... on AssetReference {
      asset {
        rowId
        originalFilename
      }
    }
    ... on SymbolReference {
      document {
        ...UsageDocument
      }
    }
    ... on DocumentLinkReference {
      document {
        ...UsageDocument
      }
    }
  }
`)

export const NodeUsagesQuery = graphql(`
  query NodeUsages(
    $nodeId: UUID!
    $danglingOnly: Boolean!
    $first: Int!
    $after: Cursor
  ) {
    treeNodeUsages(
      pNodeId: $nodeId
      pDanglingOnly: $danglingOnly
      first: $first
      after: $after
    ) {
      nodes {
        ...UsageReference
      }
      pageInfo {
        hasNextPage
        endCursor
      }
      totalCount
    }
  }
`)
