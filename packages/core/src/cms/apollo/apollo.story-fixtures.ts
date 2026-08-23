import { ApolloClient, HttpLink } from '@apollo/client'

import { createCmsCache } from './index.js'

/** Story-fixture Apollo client wired against the msw-mocked `/api/graphql`. */
export function createStoryApolloClient() {
  return new ApolloClient({
    link: new HttpLink({ uri: '/api/graphql' }),
    cache: createCmsCache(),
  })
}
