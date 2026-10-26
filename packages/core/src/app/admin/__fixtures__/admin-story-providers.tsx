'use client'

import type { ReactNode } from 'react'

import type { Decorator } from '@storybook/react-vite'

import { within } from 'storybook/test'

import { withAuthClient } from '#app/auth/__fixtures__/auth-story-mocks.jsx'
import { StoryApolloProvider } from '#cms/apollo/apollo-provider.story-fixtures.jsx'
import { Toast, Toaster } from '#ui/toast'

/** Fresh Apollo cache per story so listings never start from another story's data. */
export function AdminStoryProviders({ children }: { children: ReactNode }) {
  return (
    <StoryApolloProvider>
      <Toast.Provider>
        {children}
        <Toaster />
      </Toast.Provider>
    </StoryApolloProvider>
  )
}

/** Auth client plus Apollo and toasts, for screens that render their own frame. */
export const adminStoryDecorators: Decorator[] = [
  withAuthClient,
  (Story) => (
    <AdminStoryProviders>
      <Story />
    </AdminStoryProviders>
  ),
]

/** Auth client plus Apollo and toasts around a fixed-height section, for the admin section stories. */
export const adminSectionDecorators: Decorator[] = [
  withAuthClient,
  (Story) => (
    <AdminStoryProviders>
      <div style={{ height: 480, padding: 16 }}>
        <Story />
      </div>
    </AdminStoryProviders>
  ),
]

/** The row menu trigger of a grid row, scrolled into view so the click lands. */
export function rowActionsButton(row: HTMLElement) {
  const button = within(row).getByRole('button', { name: 'Actions' })
  button.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  return button
}
