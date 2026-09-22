import { graphql } from '#gql'

export const AssetDeliveryQuery = graphql(`
  query AssetDelivery(
    $requests: [AssetDeliveryRequest!]!
    $image: ImageDeliveryInput
  ) {
    assetDelivery(requests: $requests, image: $image) {
      id
      kind
      mimeType
      width
      height
      thumbhash
      src
      sources {
        width
        url
      }
      downloadUrl
      altText
      caption
      customMetadata
      transform
    }
  }
`)
