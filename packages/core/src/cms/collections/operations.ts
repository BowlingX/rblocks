import { graphql } from '#gql'

export const CollectionItemQuery = graphql(`
  query CollectionItem($rowId: UUID!) {
    collectionItem(rowId: $rowId) {
      ...ContentCollectionItem
      draftData
      deletedAt
    }
  }
`)
