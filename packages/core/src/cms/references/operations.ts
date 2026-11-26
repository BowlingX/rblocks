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

export const UsageItemFragment = graphql(`
  fragment UsageItem on CollectionItem {
    rowId
    draftTitle
    collection {
      rowId
      name
    }
  }
`)

export const UsageReferenceFragment = graphql(`
  fragment UsageReference on ContentRef {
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
    sourceItem {
      ...UsageItem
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
        deletedName
      }
    }
    ... on DocumentLinkReference {
      document {
        ...UsageDocument
        deletedName
      }
    }
    ... on ItemReference {
      item {
        ...UsageItem
      }
    }
  }
`)

export const NodeUsagesQuery = graphql(`
  query NodeUsages(
    $nodeIds: [UUID!]!
    $danglingOnly: Boolean!
    $first: Int!
    $after: Cursor
  ) {
    treeNodeUsages(
      pNodeIds: $nodeIds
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

export const ItemUsagesQuery = graphql(`
  query ItemUsages($itemIds: [UUID]!, $first: Int!, $after: Cursor) {
    collectionItemUsages(pItemIds: $itemIds, first: $first, after: $after) {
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

export const PublishReferenceWarningsQuery = graphql(`
  query PublishReferenceWarnings(
    $publishId: UUID!
    $opIds: [UUID]
    $excludeOpIds: [UUID]
    $first: Int!
  ) {
    publishReferenceWarnings(
      pPublishId: $publishId
      pOpIds: $opIds
      pExcludeOpIds: $excludeOpIds
      first: $first
    ) {
      nodes {
        ...UsageReference
      }
      pageInfo {
        hasNextPage
      }
    }
  }
`)
