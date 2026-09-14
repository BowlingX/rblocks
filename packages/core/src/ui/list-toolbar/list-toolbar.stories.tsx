import { expect, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { Button } from '#ui/button'
import { SearchInput } from '#ui/search-input'

import { ListToolbar } from './list-toolbar.js'

const meta = preview.meta({
  title: 'UI/ListToolbar',
  component: ListToolbar,
  parameters: { layout: 'padded' },
})

export const Default = meta.story({
  args: {
    search: (
      <SearchInput
        value=""
        onValueChange={() => {}}
        aria-label="Search users"
      />
    ),
    summary: '12 users',
    actions: <Button variant="primary">Invite user</Button>,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByLabelText('Search users')).toBeInTheDocument()
    await expect(canvas.getByText('12 users')).toBeInTheDocument()
    await expect(
      canvas.getByRole('button', { name: 'Invite user' }),
    ).toBeInTheDocument()
  },
})
