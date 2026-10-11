import { expect, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { Text } from '#ui/text'

import { ResizablePane } from './resizable-pane.js'

/**
 * A column of a flex layout the user resizes by dragging its inner edge or with the arrow keys.
 */
const meta = preview.meta({
  title: 'UI/Layout/ResizablePane',
  parameters: { layout: 'fullscreen' },
  render: () => (
    <div style={{ display: 'flex', height: '100vh' }}>
      <ResizablePane
        side="start"
        label="Resize list"
        defaultWidth={240}
        minWidth={160}
        maxWidth={400}
      >
        <Text render={<nav style={{ padding: '1rem' }} />}>List</Text>
      </ResizablePane>
      <Text render={<main style={{ flex: 1, padding: '1rem' }} />}>
        Content
      </Text>
    </div>
  ),
})

export const Start = meta.story({
  play: async ({ canvasElement }) => {
    const handle = within(canvasElement).getByRole('slider', {
      name: 'Resize list',
    })
    handle.focus()
    await userEvent.keyboard('{ArrowRight}')
    await expect(handle).toHaveAttribute('aria-valuenow', '250')
  },
})
