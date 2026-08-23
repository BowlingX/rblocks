import type { ReactNode } from 'react'

import { ApolloProvider } from '@apollo/client/react'
import { HttpResponse } from 'msw'

import { createStoryApolloClient } from '#cms/apollo/apollo.story-fixtures.js'
import { Toast, Toaster } from '#ui/toast'

import { mockFetchDocumentVariantsQueryBlocks } from '../static/__mocks__/msw.js'

export const STORY_DOCUMENT_ID = '4f5b9d68-0000-4000-8000-000000000001'

const storyClient = createStoryApolloClient()

/** Apollo + toast chrome for the variant form stories, which mutate over msw. */
export function VariantFormStoryFrame({ children }: { children: ReactNode }) {
  return (
    <ApolloProvider client={storyClient}>
      <Toast.Provider>
        {children}
        <Toaster />
      </Toast.Provider>
    </ApolloProvider>
  )
}

export const emptyDocumentVariantsHandler =
  mockFetchDocumentVariantsQueryBlocks(() =>
    HttpResponse.json({
      data: {
        documentVariants: {
          __typename: 'DocumentVariantConnection' as const,
          nodes: [],
        },
      },
    }),
  )
