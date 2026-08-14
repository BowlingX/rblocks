import { useState } from 'react'

import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'

import type { ImageEditDialogProps } from './image-edit-dialog.js'

import { ASSET_ID } from './__fixtures__/image-edit-story-fixtures.jsx'
import { ImageEditDialog } from './image-edit-dialog.js'
import { EMPTY_IMAGE_EDIT } from './image-edit-value.js'

const INTRINSIC = { width: 4000, height: 3000 }

/** Owns the open state so Cancel can genuinely close the dialog. */
function DialogHost(props: ImageEditDialogProps) {
  const [open, setOpen] = useState(true)
  return <ImageEditDialog {...props} open={open} onOpenChange={setOpen} />
}

/**
 * Per-placement image editing: crop, focal point and orientation beside an
 * alt-text override and a loading-priority hint. The dialog holds a local
 * draft and writes once, on Apply.
 */
const meta = preview.meta({
  title: 'CMS/Assets/ImageEditDialog',
  component: ImageEditDialog,
  parameters: { layout: 'centered' },
  render: (args) => <DialogHost {...args} />,
  args: {
    assetId: ASSET_ID,
    intrinsicSize: INTRINSIC,
    value: EMPTY_IMAGE_EDIT,
    onApply: fn(),
    open: true,
    onOpenChange: fn(),
  },
})

async function awaitDialog(canvasElement: HTMLElement) {
  const body = within(canvasElement.ownerDocument.body)
  await waitFor(
    () =>
      expect(
        body.getByRole('button', { name: /rotate right/iu }),
      ).toBeInTheDocument(),
    { timeout: 10000 },
  )
  return body
}

/** The editor mounts inside the dialog, with a frame the body gave a size. */
export const Default = meta.story({
  async play({ canvasElement }) {
    const body = await awaitDialog(canvasElement)
    await expect(body.getByRole('button', { name: 'Apply' })).toBeVisible()
    await expect(
      body.getByRole('slider', { name: /crop width/iu }),
    ).toBeInTheDocument()

    // The frame is sized in container-query units against the viewport's own
    // block size, so it collapses to a sliver if the body stops handing one
    // down, while every control still renders.
    const frame = canvasElement.ownerDocument.querySelector(
      '[data-testid="image-editor-frame"]',
    )!
    await waitFor(() => {
      const box = frame.getBoundingClientRect()
      expect(box.height).toBeGreaterThan(200)
      expect(box.width).toBeGreaterThan(200)
    })

    // The preview itself has to load: a broken src leaves the whole stage
    // looking right while showing nothing.
    const image = frame.querySelector('img')!
    await waitFor(() => expect(image.naturalWidth).toBeGreaterThan(0))
  },
})

/** Rotates once, then leaves through `button`. */
async function editAndClose(canvasElement: HTMLElement, button: string) {
  const body = await awaitDialog(canvasElement)
  await userEvent.click(body.getByRole('button', { name: /rotate right/iu }))
  await userEvent.click(body.getByRole('button', { name: button }))
}

/** Cancel discards the draft, so opening and closing cannot dirty a document. */
export const CancelDiscards = meta.story({
  async play({ args, canvasElement }) {
    await editAndClose(canvasElement, 'Cancel')
    await expect(args.onApply).not.toHaveBeenCalled()
  },
})

/** Apply commits the whole draft in one write. */
export const ApplyCommits = meta.story({
  async play({ args, canvasElement }) {
    await editAndClose(canvasElement, 'Apply')
    await waitFor(() => expect(args.onApply).toHaveBeenCalledTimes(1))
    expect(args.onApply).toHaveBeenCalledWith(
      expect.objectContaining({
        transform: expect.objectContaining({ rotate: 90 }),
      }),
    )
  },
})

/** Applying without touching anything writes nothing. */
export const ApplyWithoutChangesIsNoOp = meta.story({
  async play({ args, canvasElement }) {
    const body = await awaitDialog(canvasElement)
    await userEvent.click(body.getByRole('button', { name: 'Apply' }))
    await expect(args.onApply).not.toHaveBeenCalled()
  },
})

/** Alt text and priority ride along with the geometry. */
export const EditsAltAndPriority = meta.story({
  async play({ args, canvasElement }) {
    const body = await awaitDialog(canvasElement)
    await userEvent.type(
      body.getByRole('textbox', { name: /alternative text/iu }),
      'Golden hour',
    )
    await userEvent.click(body.getByRole('switch', { name: /high priority/iu }))
    await userEvent.click(body.getByRole('button', { name: 'Apply' }))
    await waitFor(() =>
      expect(args.onApply).toHaveBeenCalledWith(
        expect.objectContaining({ alt: 'Golden hour', priority: true }),
      ),
    )
  },
})

/** Blank alt input clears the override rather than marking it decorative. */
export const BlankAltBecomesNoOverride = meta.story({
  args: { value: { ...EMPTY_IMAGE_EDIT, alt: 'Old text' } },
  async play({ args, canvasElement }) {
    const body = await awaitDialog(canvasElement)
    await userEvent.clear(
      body.getByRole('textbox', { name: /alternative text/iu }),
    )
    await userEvent.click(body.getByRole('button', { name: 'Apply' }))
    await waitFor(() =>
      expect(args.onApply).toHaveBeenCalledWith(
        expect.objectContaining({ alt: null }),
      ),
    )
  },
})

/** Read-only hides Apply and freezes every control. */
export const ReadOnly = meta.story({
  args: { readOnly: true },
  async play({ canvasElement }) {
    const body = await awaitDialog(canvasElement)
    await expect(
      body.queryByRole('button', { name: 'Apply' }),
    ).not.toBeInTheDocument()
    await expect(
      body.getByRole('slider', { name: /crop width/iu }),
    ).toBeDisabled()
  },
})
