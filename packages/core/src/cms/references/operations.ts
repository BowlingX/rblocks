import { graphql } from '#gql'

export const UsageDocumentFragment = graphql(`
  fragment UsageDocument on Document {
    rowId
    documentTrees(first: 1) {
      nodes {
        rowId
        name
        ... on PageNode {
          slugPath
        }
      }
    }
    symbolTrees(first: 1) {
      nodes {
        rowId
        name
        ... on Symbol {
          slugPath
        }
      }
    }
    templateTrees(first: 1) {
      nodes {
        rowId
        name
        ... on Template {
          slugPath
        }
      }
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
  query NodeUsages($nodeId: UUID!, $first: Int!, $after: Cursor) {
    treeNodeUsages(pNodeId: $nodeId, first: $first, after: $after) {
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
