import { ApolloLink, HttpLink } from '@apollo/client'
import { GraphQLWsLink } from '@apollo/client/link/subscriptions'
import { getMainDefinition } from '@apollo/client/utilities'
import { createClient } from 'graphql-ws'

import { toWsUrl } from '#utils/to-ws-url.js'

/** Queries and mutations over HTTP, subscriptions over a graphql-ws socket to the same endpoint. */
export function createCmsLink(uri: string) {
  const wsClient = createClient({
    url: toWsUrl(uri),
    keepAlive: 10_000,
    lazy: true,
    retryAttempts: Infinity,
  })
  const link = ApolloLink.split(
    ({ query }) => {
      const def = getMainDefinition(query)
      return (
        def.kind === 'OperationDefinition' && def.operation === 'subscription'
      )
    },
    new GraphQLWsLink(wsClient),
    new HttpLink({ uri, credentials: 'include' }),
  )
  return { link, wsClient }
}
