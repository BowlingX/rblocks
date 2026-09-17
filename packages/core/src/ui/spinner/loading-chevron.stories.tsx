import { useState } from 'react'

import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { Button } from '#ui/button'

import { LoadingChevron } from './loading-chevron.js'

/** A dropdown chevron that morphs into a spinner while options load, so a trigger never swaps icons. */
const meta = preview.meta({
  title: 'UI/Spinner/LoadingChevron',
  component: LoadingChevron,
  parameters: { layout: 'centered' },
  args: { loading: false },
  decorators: [
    (Story) => (
      <div style={{ color: 'var(--blocks-foreground)', width: 32, height: 32 }}>
        <Story />
      </div>
    ),
  ],
})

export const Idle = meta.story({})

export const Loading = meta.story({ args: { loading: true } })

function Toggle() {
  const [loading, setLoading] = useState(false)
  return (
    <Button
      variant="secondary"
      onClick={() => setLoading((value) => !value)}
      startIcon={<LoadingChevron loading={loading} />}
    >
      {loading ? 'Loading' : 'Idle'}
    </Button>
  )
}

/** Loading that ends at once never shows the ring; once shown it stays for its minimum time and finishes its turn. */
export const Morph = meta.story({
  render: () => <Toggle />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const button = canvas.getByRole('button')
    const icon = () => canvasElement.querySelector('svg')!

    await userEvent.dblClick(button)
    await new Promise((resolve) => setTimeout(resolve, 300))
    await expect(icon()).not.toHaveAttribute('data-loading')

    await userEvent.click(button)
    await waitFor(() => expect(icon()).toHaveAttribute('data-loading'))
    await userEvent.click(button)
    await expect(icon()).toHaveAttribute('data-loading')
    await waitFor(() => expect(icon()).not.toHaveAttribute('data-loading'), {
      timeout: 2000,
    })
  },
})
