import { useState } from 'react'

import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { Button } from '#ui/button'

import { Dialog } from './index.js'

const onConfirm = fn()

function ConfirmHost({
  variant,
  action,
}: {
  variant?: 'default' | 'destructive'
  action: () => void | Promise<void>
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Delete item</Button>
      <Dialog.Confirm
        open={open}
        onOpenChange={setOpen}
        title="Delete this item?"
        description="The item is removed permanently."
        confirmLabel="Delete"
        variant={variant}
        onConfirm={async () => {
          await action()
          setOpen(false)
        }}
      />
    </>
  )
}

const meta = preview.meta({
  title: 'UI/Dialog/Confirm',
  component: Dialog.Confirm,
  beforeEach: () => {
    onConfirm.mockClear()
  },
})

/** Confirming runs the action and closes; cancelling only closes. */
export const Default = meta.story({
  render: () => <ConfirmHost action={onConfirm} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    await userEvent.click(canvas.getByRole('button', { name: 'Delete item' }))
    await body.findByRole('alertdialog', { name: 'Delete this item?' })
    await userEvent.click(body.getByRole('button', { name: 'Cancel' }))
    await expect(onConfirm).not.toHaveBeenCalled()

    await userEvent.click(canvas.getByRole('button', { name: 'Delete item' }))
    await userEvent.click(await body.findByRole('button', { name: 'Delete' }))
    await expect(onConfirm).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(body.queryByRole('alertdialog')).toBeNull())
  },
})

/** Destructive actions use the danger button; both buttons are disabled while the action runs. */
export const Destructive = meta.story({
  render: () => (
    <ConfirmHost
      variant="destructive"
      action={() => new Promise((resolve) => setTimeout(resolve, 300))}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    await userEvent.click(canvas.getByRole('button', { name: 'Delete item' }))
    const confirm = await body.findByRole('button', { name: 'Delete' })
    await userEvent.click(confirm)
    await expect(confirm).toBeDisabled()
    await expect(body.getByRole('button', { name: 'Cancel' })).toBeDisabled()
  },
})
