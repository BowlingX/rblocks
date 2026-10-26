import { type PropsWithChildren, useState } from 'react'

import { ApolloProvider } from '@apollo/client/react'

import { createStoryApolloClient } from './apollo.story-fixtures.js'

/** A fresh story Apollo client for each mount, so no story starts from another story's cache. */
export function StoryApolloProvider({ children }: PropsWithChildren) {
  const [client] = useState(createStoryApolloClient)
  return <ApolloProvider client={client}>{children}</ApolloProvider>
}
