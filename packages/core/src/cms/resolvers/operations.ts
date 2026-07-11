import { graphql } from '#gql'

export const AssetDeliveryQuery = graphql(`
  query AssetDelivery($ids: [UUID!]!, $image: ImageDeliveryInput) {
    assetDelivery(ids: $ids, image: $image) {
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
      customMetadata
    }
  }
`)
