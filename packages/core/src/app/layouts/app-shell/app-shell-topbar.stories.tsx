import type { Meta, StoryObj } from '@storybook/react-vite'

import { AuthClientProvider } from '#app/auth/client.jsx'

import { AppShellTopbar } from './app-shell-topbar.js'

const meta: Meta<typeof AppShellTopbar> = {
  title: 'App/AppShellTopbar',
  component: AppShellTopbar,
  parameters: {
    layout: 'fullscreen',
  },
  decorators: [
    (Story) => (
      <AuthClientProvider baseURL="http://localhost:9005">
        <div style={{ height: '200px', position: 'relative' }}>
          <Story />
        </div>
      </AuthClientProvider>
    ),
  ],
}

export default meta

type Story = StoryObj<typeof AppShellTopbar>

export const Default: Story = {}
