import { Users } from 'lucide-react'
import { expect, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { Button } from '#ui/button'

import { EmptyState } from './empty-state.js'

const meta = preview.meta({
  title: 'UI/EmptyState',
  component: EmptyState,
  parameters: { layout: 'padded' },
})

export const Default = meta.story({
  args: {
    icon: <Users />,
    title: 'No users yet',
    description: 'Invite the first member of your team to get started.',
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent(
      'No users yet',
    )
  },
})

export const WithAction = meta.story({
  args: {
    title: 'No identity providers',
    description:
      'Connect Google or any OpenID Connect provider for single sign-on.',
    action: <Button variant="primary">Add provider</Button>,
  },
})
