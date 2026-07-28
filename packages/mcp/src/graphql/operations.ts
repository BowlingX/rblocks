import { graphql } from '../gql/gql.js'

export const FindDocumentsQuery = graphql(`
  query McpFindDocuments($query: String!, $type: [String], $limit: Int) {
    findDocuments(pQuery: $query, pType: $type, pLimit: $limit) {
      nodes {
        rowId
        name
        ... on PageNode {
          slugPath
          type
          documentId
        }
      }
    }
  }
`)

export const FindSymbolsQuery = graphql(`
  query McpFindSymbols($query: String!, $limit: Int) {
    findSymbols(pQuery: $query, pLimit: $limit) {
      nodes {
        rowId
        name
        slugPath
        ... on Symbol {
          documentId
        }
      }
    }
  }
`)

export const FindTemplatesQuery = graphql(`
  query McpFindTemplates($query: String!, $limit: Int) {
    findTemplates(pQuery: $query, pLimit: $limit) {
      nodes {
        rowId
        name
        slugPath
        ... on Template {
          documentId
        }
      }
    }
  }
`)

export const ResolvePageQuery = graphql(`
  query McpResolvePage($rowId: UUID!) {
    documentTrees(condition: { rowId: $rowId }, first: 1) {
      nodes {
        rowId
        name
        ... on PageNode {
          slugPath
          type
          documentId
          defaultVariant {
            rowId
          }
        }
      }
    }
  }
`)

/**
 * `resolvedDocument` serves the PUBLISHED mirror unless a variant is named —
 * omitting `variantId` selects the published copy, null until published.
 * Editing tools always want the draft.
 */
export const DraftDocumentQuery = graphql(`
  query McpDraftDocument($rowId: UUID!, $variantId: UUID!) {
    documentTrees(condition: { rowId: $rowId }, first: 1) {
      nodes {
        ... on PageNode {
          resolvedDocument(variantId: $variantId)
          inlinedSymbolIds
        }
      }
    }
  }
`)

// The asset selection is spelled out in both queries rather than shared through a
// fragment: nothing here unmasks a fragment (tool results are serialised untyped),
// so an exported fragment document would be an export with no consumer.
export const SearchAssetsQuery = graphql(`
  query McpSearchAssets($search: String, $limit: Int) {
    assetSearchNodes(pSearch: $search, first: $limit) {
      nodes {
        __typename
        rowId
        name
        slug
        ... on AssetNode {
          asset {
            __typename
            rowId
            category
            state
            contentType
            originalFilename
            altText
            ... on ImageAsset {
              width
              height
              thumbhash
            }
            ... on VideoAsset {
              width
              height
              durationSeconds
            }
          }
        }
      }
    }
  }
`)

export const ListAssetsQuery = graphql(`
  query McpListAssets($limit: Int) {
    assetFolderNodes(first: $limit) {
      nodes {
        __typename
        rowId
        name
        slug
        ... on AssetNode {
          asset {
            __typename
            rowId
            category
            state
            contentType
            originalFilename
            altText
            ... on ImageAsset {
              width
              height
              thumbhash
            }
            ... on VideoAsset {
              width
              height
              durationSeconds
            }
          }
        }
      }
    }
  }
`)

export const CreateDocumentMutation = graphql(`
  mutation McpCreateDocument($rowId: UUID!, $data: Base64EncodedBinary!) {
    createDocumentWithContent(input: { pRowId: $rowId, pData: $data }) {
      result {
        documentId
      }
    }
  }
`)

export const AddTreeNodeMutation = graphql(`
  mutation McpAddTreeNode(
    $parentId: UUID
    $slug: String!
    $documentId: UUID!
    $orderIndex: String!
    $name: String!
    $type: String
  ) {
    addTreeNode(
      input: {
        pParentId: $parentId
        pSlug: $slug
        pDocumentId: $documentId
        pOrderIndex: $orderIndex
        pName: $name
        pType: $type
        pNodeType: document
      }
    ) {
      result {
        rowId
        slug
        slugPath
      }
    }
  }
`)

export const CreateSymbolMutation = graphql(`
  mutation McpCreateSymbol(
    $symbolId: UUID!
    $data: Base64EncodedBinary!
    $name: String!
    $slug: String!
    $parentId: UUID
  ) {
    createSymbolWithDocument(
      input: {
        pSymbolId: $symbolId
        pData: $data
        pName: $name
        pSlug: $slug
        pParentId: $parentId
      }
    ) {
      result {
        rowId
        slug
        slugPath
      }
    }
  }
`)

export const AddTemplateNodeMutation = graphql(`
  mutation McpAddTemplateNode(
    $parentId: UUID
    $slug: String!
    $documentId: UUID!
    $orderIndex: String!
    $name: String!
  ) {
    addTemplateNode(
      input: {
        pParentId: $parentId
        pSlug: $slug
        pDocumentId: $documentId
        pOrderIndex: $orderIndex
        pName: $name
        pNodeType: template
      }
    ) {
      result {
        rowId
        slug
        slugPath
      }
    }
  }
`)

export const AgentIdentityQuery = graphql(`
  query McpAgentIdentity {
    currentUserName
    currentClientId
    currentClient {
      name
    }
  }
`)

export const VariantStampQuery = graphql(`
  query McpVariantStamp($variantId: UUID!) {
    documentVariant(rowId: $variantId) {
      rowId
      updatedAt
      status
    }
  }
`)

export const ResolveSymbolQuery = graphql(`
  query McpResolveSymbol($rowId: UUID!) {
    symbolTrees(condition: { rowId: $rowId }, first: 1) {
      nodes {
        rowId
        name
        ... on Symbol {
          documentId
          defaultVariant {
            rowId
          }
        }
      }
    }
  }
`)

export const ResolveTemplateQuery = graphql(`
  query McpResolveTemplate($rowId: UUID!) {
    templateTrees(condition: { rowId: $rowId }, first: 1) {
      nodes {
        rowId
        name
        ... on Template {
          documentId
          defaultVariant {
            rowId
          }
        }
      }
    }
  }
`)

export const SymbolDocumentQuery = graphql(`
  query McpSymbolDocument($rowId: UUID!) {
    symbolTrees(condition: { rowId: $rowId }, first: 1) {
      nodes {
        rowId
        name
        ... on Symbol {
          documentId
        }
      }
    }
  }
`)

export const AssetPreviewsQuery = graphql(`
  query McpAssetPreviews($ids: [UUID!]!) {
    assetPreviews(ids: $ids) {
      id
      kind
      state
      width
      height
      thumbhash
    }
  }
`)
