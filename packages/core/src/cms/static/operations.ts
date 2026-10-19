import { graphql } from '#gql'

export const FetchedVariantFragment = graphql(`
  fragment FetchedVariant on DocumentVariant {
    rowId
    documentId
    displayName
    startAt
    endAt
  }
`)

export const FetchPublishedPageBySlugQuery = graphql(`
  query FetchPublishedPageBySlug(
    $slugPath: String!
    $context: DocumentVariantContextInput
  ) {
    resolvePublishedPage(slugPath: $slugPath) {
      __typename
      resolvedDocument(context: $context)
      inlinedSymbolIds(context: $context)
      document {
        resolvedVariant(pContext: $context) {
          ...FetchedVariant
          metadata: publishedMetadata
        }
      }
    }
  }
`)

export const FetchDraftPageBySlugQuery = graphql(`
  query FetchDraftPageBySlug(
    $slugPath: String!
    $context: DocumentVariantContextInput
  ) {
    resolvePage(slugPath: $slugPath) {
      __typename
      ... on PageNode {
        resolvedDocument(context: $context, published: false)
        inlinedSymbolIds(context: $context, published: false)
        document {
          resolvedVariant(pContext: $context, pPublished: false) {
            ...FetchedVariant
            metadata: draftMetadata
          }
          documentVariants(orderBy: [ORDER_INDEX_ASC]) {
            nodes {
              rowId
              displayName
            }
          }
        }
      }
    }
  }
`)

export const FetchPublishedSymbolBySlugQuery = graphql(`
  query FetchPublishedSymbolBySlug(
    $slugPath: String!
    $context: DocumentVariantContextInput
  ) {
    resolvePublishedSymbol(slugPath: $slugPath) {
      resolvedDocument(context: $context)
      inlinedSymbolIds(context: $context)
      document {
        resolvedVariant(pContext: $context) {
          ...FetchedVariant
          metadata: publishedMetadata
        }
      }
    }
  }
`)

export const FetchDraftSymbolBySlugQuery = graphql(`
  query FetchDraftSymbolBySlug(
    $slugPath: String!
    $context: DocumentVariantContextInput
  ) {
    resolveSymbol(slugPath: $slugPath) {
      __typename
      ... on Symbol {
        resolvedDocument(context: $context, published: false)
        inlinedSymbolIds(context: $context, published: false)
        document {
          resolvedVariant(pContext: $context, pPublished: false) {
            ...FetchedVariant
            metadata: draftMetadata
          }
        }
      }
    }
  }
`)
