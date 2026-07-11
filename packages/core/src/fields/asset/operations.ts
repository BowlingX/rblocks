import { graphql } from '#gql'

export const AssetFieldPreviewsQuery = graphql(`
  query AssetFieldPreviews($ids: [UUID!]!) {
    assetPreviews(ids: $ids) {
      id
      kind
      mimeType
      width
      height
      thumbhash
      altText
      customMetadata
    }
  }
`)
