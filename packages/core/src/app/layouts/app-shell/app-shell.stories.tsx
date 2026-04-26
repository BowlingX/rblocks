import type { Meta, StoryObj } from '@storybook/react-vite'

import { AuthClientProvider } from '#app/auth/client.jsx'
import { EmptyState } from '#app/routes/empty-state'

import { AppShell } from './app-shell.js'

const meta: Meta<typeof AppShell> = {
  title: 'App/AppShell',
  component: AppShell,
  parameters: {
    layout: 'fullscreen',
  },
  decorators: [
    (Story) => (
      <AuthClientProvider baseURL="http://localhost:9000">
        <Story />
      </AuthClientProvider>
    ),
  ],
}

export default meta

type Story = StoryObj<typeof AppShell>

export const WithEmptyState: Story = {
  render: () => (
    <AppShell>
      <EmptyState />
    </AppShell>
  ),
}
