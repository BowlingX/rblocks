import type { ReactNode } from 'react'

import { StoryApolloProvider } from '#cms/apollo/apollo-provider.story-fixtures.jsx'
import { Toast, Toaster } from '#ui/toast'

export const STORY_DOCUMENT_ID = '4f5b9d68-0000-4000-8000-000000000001'

/** Apollo + toast chrome for the variant form stories, which mutate over msw. */
export function VariantFormStoryFrame({ children }: { children: ReactNode }) {
  return (
    <StoryApolloProvider>
      <Toast.Provider>
        {children}
        <Toaster />
      </Toast.Provider>
    </StoryApolloProvider>
  )
}
