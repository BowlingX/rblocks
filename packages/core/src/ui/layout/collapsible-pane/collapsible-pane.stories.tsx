import { Plus } from 'lucide-react'
import { expect, fireEvent, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { IconButton } from '#ui/icon-button'

import { CollapsiblePane } from './collapsible-pane.js'

const rows = (name: string) =>
  Array.from({ length: 40 }, (_, index) => (
    <button key={index} type="button">
      {`${name} ${index + 1}`}
    </button>
  ))

/** The lower part of a column: its header folds it, its top edge resizes it. */
const meta = preview.meta({
  title: 'UI/Layout/CollapsiblePane',
  component: CollapsiblePane,
  parameters: { layout: 'fullscreen' },
  args: {
    title: 'Outline',
    label: 'Resize outline',
    suffix: (
      <IconButton aria-label="Add component">
        <Plus />
      </IconButton>
    ),
    children: rows('Node'),
  },
  decorators: [
    (Story) => (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: 280,
          height: 600,
        }}
      >
        <div style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
          {rows('Page')}
        </div>
        <Story />
      </div>
    ),
  ],
})

async function openPane(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  const handle = canvas.getByRole('slider', { name: 'Resize outline' })
  const height = () => handle.parentElement!.getBoundingClientRect().height
  const settles = (expected: number) =>
    waitFor(() => expect(Math.abs(height() - expected)).toBeLessThan(2))
  const drag = (by: number) => {
    fireEvent.pointerDown(handle, { clientY: 300 })
    fireEvent.pointerMove(document, { clientY: 300 + by })
    fireEvent.pointerUp(document, { clientY: 300 + by })
  }
  await waitFor(() => expect(handle).toHaveAttribute('aria-valuenow', '270'))
  return { canvas, handle, settles, drag }
}

/** Dragging the edge or the arrow keys resize the pane within its bounds. */
export const Resizes = meta.story({
  play: async ({ canvasElement }) => {
    const { handle, settles, drag } = await openPane(canvasElement)
    drag(-60)
    await settles(330)
    drag(-600)
    await settles(480)

    handle.focus()
    await userEvent.keyboard('{ArrowDown}')
    await settles(470)
  },
})

/** The header folds the pane and unmounts its content; opening it finds its height again. */
export const Folds = meta.story({
  play: async ({ canvasElement }) => {
    const { canvas, settles } = await openPane(canvasElement)
    const header = canvas.getByRole('button', { name: 'Outline' })
    await userEvent.click(header)
    await settles(37)
    await waitFor(() =>
      expect(canvas.queryByText('Node 1')).not.toBeInTheDocument(),
    )
    await expect(
      canvas.getByRole('button', { name: 'Add component' }),
    ).toBeVisible()

    await userEvent.click(header)
    await expect(canvas.getByText('Node 1')).toBeInTheDocument()
    await settles(270)
  },
})

/** A drag far below the smallest height folds the pane, and a drag up opens it. */
export const FoldsByDrag = meta.story({
  play: async ({ canvasElement }) => {
    const { canvas, settles, drag } = await openPane(canvasElement)
    drag(250)
    await settles(37)
    await expect(
      canvas.getByRole('button', { name: 'Outline' }),
    ).toHaveAttribute('aria-expanded', 'false')

    drag(-200)
    await settles(237)
  },
})
