import { graphql } from '#gql'

export const AssetFieldEnrichmentFragment = graphql(`
  fragment AssetFieldEnrichment on Asset {
    rowId
    contentType
    altText
    customMetadata
    ... on ImageAsset {
      width
      height
      thumbhash
    }
    ... on VideoAsset {
      width
      height
    }
  }
`)

export const AssetFieldPreviewsQuery = graphql(`
  query AssetFieldPreviews($ids: [UUID!]!) {
    assetPreviews(ids: $ids) {
      ...AssetFieldEnrichment
    }
  }
`)
