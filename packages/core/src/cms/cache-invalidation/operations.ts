import { graphql } from '#gql'

export const CacheChangesSinceQuery = graphql(`
  query CacheChangesSince($since: Datetime!) {
    cacheChangesSinceList(pSince: $since) {
      topic
      event
      subjectId
      variant {
        rowId
        affectedSlugPaths
        affectedSymbolId
      }
      collection {
        rowId
        name
      }
      itemIds
    }
  }
`)
