import { useState } from 'react'

import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import * as z from 'zod'

import preview from '#.storybook/preview'
import { anchor } from '#fields/asset/anchor.js'
import { pickOverridable } from '#fields/asset/overrides.js'
import { field } from '#schema'
import {
  createPointerEvent,
  nextFrame,
} from '#ui/__fixtures__/pointer-events.js'
import { expectFooterPinned } from '#ui/form/form-pane/form-pane.story-fixtures.js'
import {
  cropPixels,
  dragBy,
  frameRect,
} from '#ui/image-editor/image-editor.story-fixtures.js'

import type { ImageEditDialogProps } from './image-edit-dialog.js'

import {
  ASSET_ID,
  awaitImageEditDialog,
  withAssetRecord,
  withGoneAsset,
  withLibraryRecord,
} from './__fixtures__/image-edit-story-fixtures.jsx'
import { ImageEditDialog } from './image-edit-dialog.js'
import { EMPTY_IMAGE_EDIT } from './image-edit-value.js'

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
  decorators: [withLibraryRecord],
  args: {
    assetId: ASSET_ID,
    value: EMPTY_IMAGE_EDIT,
    onApply: fn(),
    open: true,
    onOpenChange: fn(),
  },
})

/** The editor mounts inside the dialog, with a frame the body gave a size. */
export const Default = meta.story({
  async play({ canvasElement }) {
    const body = await awaitImageEditDialog(canvasElement)
    const apply = body.getByRole('button', { name: 'Apply' })
    await expect(apply).toBeVisible()
    await expectFooterPinned(apply)
    await expect(body.getByText(/Changes made here apply/iu)).toBeVisible()
    await expect(
      body.getAllByRole('button', { name: /helper text/iu }),
    ).toHaveLength(1)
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
  const body = await awaitImageEditDialog(canvasElement)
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

/** A crop drag lands in the draft on release. */
export const DragAppliesOnRelease = meta.story({
  async play({ args, canvasElement }) {
    const body = await awaitImageEditDialog(canvasElement)
    const root = canvasElement.ownerDocument.body
    const rect = frameRect(root)
    await dragBy(
      root.querySelector('[data-display-anchor="se"]')!,
      { x: rect.right, y: rect.bottom },
      { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 },
    )
    await userEvent.click(body.getByRole('button', { name: 'Apply' }))
    await waitFor(() =>
      expect(args.onApply).toHaveBeenCalledWith(
        expect.objectContaining({
          transform: expect.objectContaining({
            crop: expect.objectContaining({ width: 0.5, height: 0.5 }),
          }),
        }),
      ),
    )
  },
})

/** Escape mid-drag cancels the drag and leaves the dialog open. */
export const EscapeCancelsDragOnly = meta.story({
  async play({ canvasElement }) {
    const body = await awaitImageEditDialog(canvasElement)
    const root = canvasElement.ownerDocument.body
    const rect = frameRect(root)
    const handle = root.querySelector('[data-display-anchor="se"]')!
    handle.dispatchEvent(
      createPointerEvent('pointerdown', rect.right, rect.bottom),
    )
    await nextFrame()
    handle.dispatchEvent(
      createPointerEvent(
        'pointermove',
        rect.left + rect.width / 2,
        rect.top + rect.height / 2,
      ),
    )
    await nextFrame()
    await nextFrame()
    await waitFor(() => expect(cropPixels(root).width).toBe(2000))
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(cropPixels(root).width).toBe(4000))
    await expect(body.getByRole('button', { name: 'Apply' })).toBeVisible()
  },
})

/** Applying without touching anything writes nothing. */
export const ApplyWithoutChangesIsNoOp = meta.story({
  async play({ args, canvasElement }) {
    const body = await awaitImageEditDialog(canvasElement)
    await userEvent.click(body.getByRole('button', { name: 'Apply' }))
    await expect(args.onApply).not.toHaveBeenCalled()
  },
})

/** Alt text and priority ride along with the geometry. */
export const EditsAltAndPriority = meta.story({
  async play({ args, canvasElement }) {
    const body = await awaitImageEditDialog(canvasElement)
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
    const body = await awaitImageEditDialog(canvasElement)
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

/** The dialog stays closed for an asset deleted from the library; its edit buttons are disabled instead. */
export const GoneAsset = meta.story({
  decorators: [withGoneAsset],
  async play({ canvasElement }) {
    const body = within(canvasElement.ownerDocument.body)
    await expect(body.queryByRole('dialog')).not.toBeInTheDocument()
  },
})

/** Read-only hides Apply and freezes every control. */
export const ReadOnly = meta.story({
  args: { readOnly: true },
  async play({ canvasElement }) {
    const body = await awaitImageEditDialog(canvasElement)
    await expect(
      body.queryByRole('button', { name: 'Apply' }),
    ).not.toBeInTheDocument()
    await expect(
      body.getByRole('slider', { name: /crop width/iu }),
    ).toBeDisabled()
    await expect(
      body.getByRole('textbox', { name: /alternative text/iu }),
    ).toHaveAttribute('readonly')
  },
})

const assetMetadataSchema = field.object({
  copyright: field.string({ label: 'Copyright' }).optional(),
  badge: field
    .discriminatedUnion('show', [
      field.object({
        show: z.literal(true),
        position: anchor({ label: 'Badge position' }),
      }),
      z.object({ show: z.literal(false) }),
    ])
    .optional(),
})

/** The caption and the field's `overridable` dot paths, each showing the asset's value until set here. */
export const PlacementOverrides = meta.story({
  args: {
    caption: true,
    overrides: pickOverridable(assetMetadataSchema, [
      'copyright',
      'badge.position',
    ]),
    value: { ...EMPTY_IMAGE_EDIT, metadata: { 'badge.position': 'sw' } },
  },
  async play({ args, canvasElement }) {
    const body = await awaitImageEditDialog(canvasElement)
    const copyright = body.getByRole('textbox', { name: 'Copyright' })
    await expect(copyright).toHaveAttribute('placeholder', 'Library owner')
    const chosenAnchor = body.getByRole('radio', {
      name: 'Bottom left',
      checked: true,
    })
    await expect(body.getByText('Badge position')).toBeInTheDocument()

    await userEvent.type(copyright, 'Someone else')
    await userEvent.click(chosenAnchor)
    await userEvent.click(body.getByRole('button', { name: 'Apply' }))

    await waitFor(() =>
      expect(args.onApply).toHaveBeenCalledWith(
        expect.objectContaining({
          caption: null,
          metadata: { copyright: 'Someone else' },
        }),
      ),
    )
  },
})

/** The caption text replaces the asset's own, shown as the placeholder; emptied it inherits again, Hidden shows none. */
export const CaptionText = meta.story({
  args: {
    caption: true,
    imageEdit: false,
    value: { ...EMPTY_IMAGE_EDIT, caption: 'Own text' },
  },
  render: (args) => <ImageEditDialog {...args} open />,
  async play({ args, canvasElement }) {
    const body = within(canvasElement.ownerDocument.body)
    const caption = await body.findByRole('textbox', { name: 'Text' })
    const apply = body.getByRole('button', { name: 'Apply' })
    await expect(caption).toHaveAttribute('placeholder', 'Harbour at dawn')
    await expect(
      body.queryByRole('switch', { name: /show caption/iu }),
    ).not.toBeInTheDocument()

    await userEvent.clear(caption)
    await userEvent.type(caption, 'Harbour at dusk')
    await userEvent.click(apply)
    await waitFor(() =>
      expect(args.onApply).toHaveBeenLastCalledWith(
        expect.objectContaining({ caption: 'Harbour at dusk' }),
      ),
    )

    await userEvent.clear(caption)
    await userEvent.click(apply)
    await waitFor(() =>
      expect(args.onApply).toHaveBeenLastCalledWith(
        expect.objectContaining({ caption: null }),
      ),
    )

    await userEvent.click(body.getByRole('combobox', { name: 'Caption' }))
    await userEvent.click(await body.findByRole('option', { name: 'Hidden' }))
    await userEvent.click(apply)
    await waitFor(() =>
      expect(args.onApply).toHaveBeenLastCalledWith(
        expect.objectContaining({ caption: false }),
      ),
    )
  },
})

/** Hidden is a caption option of its own; clearing the selector inherits the asset's caption again. */
export const HiddenCaption = meta.story({
  args: {
    caption: true,
    imageEdit: false,
    value: { ...EMPTY_IMAGE_EDIT, caption: false },
  },
  render: (args) => <ImageEditDialog {...args} open />,
  async play({ args, canvasElement }) {
    const body = within(canvasElement.ownerDocument.body)
    const selector = await body.findByRole('combobox', { name: 'Caption' })
    const apply = body.getByRole('button', { name: 'Apply' })
    await expect(selector).toHaveTextContent('Hidden')
    await expect(body.queryByRole('textbox', { name: 'Text' })).toBeNull()

    await userEvent.click(body.getByRole('button', { name: 'Clear' }))
    await expect(selector).toHaveTextContent('Harbour at dawn')
    await userEvent.click(apply)
    await waitFor(() =>
      expect(args.onApply).toHaveBeenLastCalledWith(
        expect.objectContaining({ caption: null }),
      ),
    )
  },
})

/** A watermarked asset starts switched on: disallowed positions are disabled and the asset's own shows as inherited. */
export const WatermarkPosition = meta.story({
  args: { caption: true },
  async play({ args, canvasElement }) {
    const body = await awaitImageEditDialog(canvasElement)
    await expect(
      body.getByRole('switch', { name: 'Show watermark' }),
    ).toBeChecked()
    await expect(body.getByRole('radio', { name: 'Top' })).toBeDisabled()
    const inherited = body.getByRole('radio', { name: 'Top right' })
    await expect(inherited).toHaveAttribute('data-inherited')
    await expect(inherited).not.toBeChecked()

    await userEvent.click(body.getByRole('radio', { name: 'Bottom left' }))
    await userEvent.click(body.getByRole('button', { name: 'Apply' }))
    await waitFor(() =>
      expect(args.onApply).toHaveBeenCalledWith(
        expect.objectContaining({ watermarkPosition: 'sw' }),
      ),
    )
  },
})

/** Switching the watermark off for one placement stores the override and drops the position. */
export const WatermarkOffHere = meta.story({
  args: { value: { ...EMPTY_IMAGE_EDIT, watermarkPosition: 'sw' } },
  async play({ args, canvasElement }) {
    const body = await awaitImageEditDialog(canvasElement)
    await userEvent.click(body.getByRole('switch', { name: 'Show watermark' }))
    await waitFor(() =>
      expect(body.queryByRole('radiogroup')).not.toBeInTheDocument(),
    )
    await userEvent.click(body.getByRole('button', { name: 'Apply' }))
    await waitFor(() =>
      expect(args.onApply).toHaveBeenCalledWith(
        expect.objectContaining({ watermark: false, watermarkPosition: null }),
      ),
    )
  },
})

/** An asset without a watermark offers the same group, switched off; switching it on reveals the position. */
export const WatermarkOnHere = meta.story({
  decorators: [withAssetRecord({ watermark: false, watermarkPosition: null })],
  async play({ args, canvasElement }) {
    const body = await awaitImageEditDialog(canvasElement)
    const toggle = body.getByRole('switch', { name: 'Show watermark' })
    await expect(toggle).not.toBeChecked()
    await expect(body.queryByRole('radiogroup')).not.toBeInTheDocument()

    await userEvent.click(toggle)
    await userEvent.click(await body.findByRole('radio', { name: 'Top left' }))
    await userEvent.click(body.getByRole('button', { name: 'Apply' }))
    await waitFor(() =>
      expect(args.onApply).toHaveBeenCalledWith(
        expect.objectContaining({ watermark: true, watermarkPosition: 'nw' }),
      ),
    )
  },
})

/** With watermarks switched off on the server the group is absent and Apply keeps the stored override. */
export const WatermarkDisabled = meta.story({
  args: {
    value: { ...EMPTY_IMAGE_EDIT, watermark: false, watermarkPosition: 'sw' },
  },
  decorators: [withAssetRecord(undefined, 'disabled')],
  async play({ args, canvasElement }) {
    const body = await awaitImageEditDialog(canvasElement)
    await expect(
      body.queryByRole('switch', { name: 'Show watermark' }),
    ).not.toBeInTheDocument()

    await userEvent.type(
      body.getByRole('textbox', { name: /alternative text/iu }),
      'Dusk',
    )
    await userEvent.click(body.getByRole('button', { name: 'Apply' }))
    await waitFor(() =>
      expect(args.onApply).toHaveBeenCalledWith(
        expect.objectContaining({
          alt: 'Dusk',
          watermark: false,
          watermarkPosition: 'sw',
        }),
      ),
    )
  },
})
