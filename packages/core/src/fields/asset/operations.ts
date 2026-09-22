import { graphql } from '#gql'

export const AssetFieldEnrichmentFragment = graphql(`
  fragment AssetFieldEnrichment on Asset {
    rowId
    contentType
    altText
    caption
    watermark
    watermarkPosition
    customMetadata
    updatedAt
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

export const AssetWatermarkConfigQuery = graphql(`
  query AssetWatermarkConfig {
    assetWatermarkConfig {
      enabled
      position
      positions
    }
  }
`)

export const AssetRecordChangedSubscription = graphql(`
  subscription AssetRecordChanged {
    assetChanged {
      event
      id
    }
  }
`)
