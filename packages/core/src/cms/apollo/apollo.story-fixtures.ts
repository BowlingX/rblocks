import type {
  GraphQLQuery,
  GraphQLSubscription,
  GraphQLSubscriptionPayload,
  GraphQLSubscriptionResolverInfo,
} from 'msw/graphql'

import { ApolloClient, ApolloLink } from '@apollo/client'

import { createCmsLink } from './cms-link.js'
import { createCmsCache } from './index.js'

/**
 * Story-fixture Apollo client wired like the editor's against the msw-mocked `/api/graphql`, subscriptions included.
 * The link is built on the first operation: graphql-ws binds `WebSocket` when created, which must be msw's.
 */
export function createStoryApolloClient() {
  let link: ApolloLink | undefined
  return new ApolloClient({
    link: new ApolloLink((operation, forward) =>
      (link ??= createCmsLink('/api/graphql').link).request(operation, forward),
    ),
    cache: createCmsCache(),
  })
}

/** The open subscriptions of one mocked operation; `publish` delivers a remote change to each. */
export function openSubscriptions<Query extends GraphQLQuery>() {
  const open = new Set<GraphQLSubscription<Query>>()
  return {
    resolver({
      subscription,
      finalize,
    }: GraphQLSubscriptionResolverInfo<Query>) {
      open.add(subscription)
      finalize(() => {
        open.delete(subscription)
      })
    },
    publish(payload: GraphQLSubscriptionPayload<Query>) {
      for (const subscription of open) subscription.publish(payload)
    },
  }
}
