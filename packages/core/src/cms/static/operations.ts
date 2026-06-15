import { graphql } from '#gql'

export const FetchedVariantFragment = graphql(`
  fragment FetchedVariant on DocumentVariant {
    rowId
    documentId
    displayName
    startAt
    endAt
    publishedMetadata
  }
`)

export const FetchPublishedPageBySlugQuery = graphql(`
  query FetchPublishedPageBySlug($slugPath: String!, $at: Datetime) {
    resolvePublishedPage(slugPath: $slugPath, at: $at) {
      __typename
      resolvedDocument(at: $at)
      inlinedSymbolIds(at: $at)
      activeVariant(at: $at) {
        ...FetchedVariant
      }
      breadcrumb {
        nodes {
          slugPath
        }
      }
    }
  }
`)

export const FetchDraftPageBySlugQuery = graphql(`
  query FetchDraftPageBySlug($slugPath: String!, $variantId: UUID) {
    resolvePage(slugPath: $slugPath, variantId: $variantId) {
      __typename
      ... on PageNode {
        resolvedDocument(variantId: $variantId)
        inlinedSymbolIds(variantId: $variantId)
        activeVariant(variantId: $variantId) {
          ...FetchedVariant
        }
      }
    }
  }
`)

export const FetchPublishedSymbolBySlugQuery = graphql(`
  query FetchPublishedSymbolBySlug($slugPath: String!, $at: Datetime) {
    resolvePublishedSymbol(slugPath: $slugPath, at: $at) {
      __typename
      ... on Symbol {
        resolvedDocument(at: $at)
        inlinedSymbolIds(at: $at)
        activeVariant(at: $at) {
          ...FetchedVariant
        }
      }
    }
  }
`)

export const FetchDraftSymbolBySlugQuery = graphql(`
  query FetchDraftSymbolBySlug($slugPath: String!, $variantId: UUID) {
    resolveSymbol(slugPath: $slugPath, variantId: $variantId) {
      __typename
      ... on Symbol {
        resolvedDocument(variantId: $variantId)
        inlinedSymbolIds(variantId: $variantId)
        activeVariant(variantId: $variantId) {
          ...FetchedVariant
        }
      }
    }
  }
`)
