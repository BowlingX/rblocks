import {
  expect,
  fireEvent,
  fn,
  userEvent,
  waitFor,
  within,
} from 'storybook/test'

import type { Anchor } from '#cms/assets/anchor.js'

import preview from '#.storybook/preview'
import {
  centerOf,
  createPointerEvent,
  nextFrame,
} from '#ui/__fixtures__/pointer-events.js'

import { ImageEditorHarness } from './image-editor-harness.story-fixtures.js'
import { ImageEditor } from './image-editor.js'
import {
  PORTRAIT,
  cropPixels,
  dragBy,
  frameRect,
} from './image-editor.story-fixtures.js'

/**
 * Crop, rotate, flip and focal-point editing for a single image. The value is
 * normalized to 0..1 fractions of the source, so it survives the image being
 * re-processed at another size.
 */
const meta = preview.meta({
  title: 'UI/ImageEditor',
  component: ImageEditor,
  parameters: { layout: 'padded' },
})

const onValueCommit = fn()

function expectHandleOnTop(canvasElement: HTMLElement, anchor: Anchor) {
  const handle = canvasElement.querySelector(
    `[data-display-anchor="${anchor}"]`,
  )!
  const { x, y } = centerOf(handle)
  expect(document.elementFromPoint(x, y)).toBe(handle)
}

/** The untouched editor: a full-frame crop and a centred focal point. */
export const Default = meta.story({
  render: () => <ImageEditorHarness />,
  play: async ({ canvasElement }) => {
    const rect = frameRect(canvasElement)
    expect(rect.width / rect.height).toBeCloseTo(4 / 3, 1)
  },
})

/** A portrait source, which fits the frame on its other axis. */
export const Portrait = meta.story({
  render: () => <ImageEditorHarness intrinsicSize={PORTRAIT} />,
  play: async ({ canvasElement }) => {
    const rect = frameRect(canvasElement)
    expect(rect.width / rect.height).toBeCloseTo(3 / 4, 1)
  },
})

/** Rotating keeps the frame fitted to the image and inside the viewport. */
export const RotatedFits = meta.story({
  render: () => <ImageEditorHarness intrinsicSize={PORTRAIT} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      canvas.getByRole('button', { name: /rotate right/iu }),
    )
    await waitFor(() => {
      const rect = frameRect(canvasElement)
      expect(rect.width / rect.height).toBeCloseTo(4 / 3, 1)
    })
    const viewport = canvasElement
      .querySelector('[data-testid="image-editor-frame"]')!
      .closest('div[class*="viewport"]')!
      .getBoundingClientRect()
    const rect = frameRect(canvasElement)
    expect(rect.top).toBeGreaterThanOrEqual(viewport.top - 1)
    expect(rect.bottom).toBeLessThanOrEqual(viewport.bottom + 1)
    expect(rect.left).toBeGreaterThanOrEqual(viewport.left - 1)
    expect(rect.right).toBeLessThanOrEqual(viewport.right + 1)
  },
})

/** A value that already carries a crop and an off-centre focal point. */
export const WithInitialCrop = meta.story({
  render: () => (
    <ImageEditorHarness
      defaultGuides
      initial={{
        crop: { x: 0.1, y: 0.15, width: 0.6, height: 0.5 },
        focalPoint: { x: 0.3, y: 0.35 },
        focalMode: 'manual',
        rotate: 0,
        flipH: false,
        flipV: false,
      }}
    />
  ),
})

/** Dragging the south-east handle resizes the crop and pins the opposite corner. */
export const CropResize = meta.story({
  render: () => <ImageEditorHarness onValueCommit={onValueCommit} />,
  play: async ({ canvasElement }) => {
    onValueCommit.mockClear()
    const rect = frameRect(canvasElement)
    const handle = canvasElement.querySelector('[data-display-anchor="se"]')!
    await dragBy(
      handle,
      { x: rect.right, y: rect.bottom },
      { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 },
    )
    await waitFor(() => {
      expect(cropPixels(canvasElement)).toMatchObject({
        width: 2000,
        height: 1500,
      })
    })
    expect(onValueCommit).toHaveBeenCalledTimes(1)
    expectHandleOnTop(canvasElement, 'se')
  },
})

/** A tiny crop shrinks the focal marker so the handles stay reachable. */
export const SmallCropFocalPoint = meta.story({
  render: () => (
    <ImageEditorHarness
      initial={{
        crop: { x: 0.4, y: 0.4, width: 0.05, height: 0.08 },
        focalPoint: { x: 0.425, y: 0.44 },
        focalMode: 'manual',
        rotate: 0,
        flipH: false,
        flipV: false,
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    const marker = canvasElement.querySelector(
      '[data-testid="image-editor-focal"]',
    )!
    await waitFor(() => {
      expect(marker.getBoundingClientRect().width).toBeLessThan(20)
    })
    expectHandleOnTop(canvasElement, 'e')
  },
})

/** Dragging inside the crop translates it without changing its size. */
export const CropMove = meta.story({
  render: () => (
    <ImageEditorHarness
      initial={{
        crop: { x: 0.2, y: 0.2, width: 0.4, height: 0.4 },
        focalPoint: { x: 0.5, y: 0.5 },
        focalMode: 'manual',
        rotate: 0,
        flipH: false,
        flipV: false,
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    const before = cropPixels(canvasElement)
    const rect = frameRect(canvasElement)
    const cropRect = canvasElement.querySelector(
      '[data-display-anchor="se"]',
    )!.parentElement!
    await dragBy(
      cropRect,
      { x: rect.left + rect.width * 0.4, y: rect.top + rect.height * 0.4 },
      { x: rect.left + rect.width * 0.5, y: rect.top + rect.height * 0.4 },
    )
    await waitFor(() => {
      expect(cropPixels(canvasElement).x).not.toBe(before.x)
    })
    expect(cropPixels(canvasElement)).toMatchObject({
      width: 1600,
      height: 1200,
    })
  },
})

/** `minCropSize` floors the crop for the pointer as well as the keyboard. */
export const MinimumCropSize = meta.story({
  render: () => <ImageEditorHarness minCropSize={1200} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const rect = frameRect(canvasElement)
    const handle = canvasElement.querySelector('[data-display-anchor="se"]')!

    await dragBy(
      handle,
      { x: rect.right, y: rect.bottom },
      { x: rect.left, y: rect.top },
    )
    const dragged = cropPixels(canvasElement)
    expect(dragged.width).toBeGreaterThanOrEqual(1200)
    expect(dragged.height).toBeGreaterThanOrEqual(1200)

    const width = canvas.getByRole('slider', { name: /crop width/iu })
    expect(Number((width as HTMLInputElement).min)).toBe(1200)
    fireEvent.change(width, { target: { value: '0' } })
    await waitFor(() => {
      expect(cropPixels(canvasElement).width).toBeGreaterThanOrEqual(1200)
    })
  },
})

/** Four quarter turns restore the exact starting value — rotation is lossless. */
export const RotateIsLossless = meta.story({
  render: () => (
    <ImageEditorHarness
      initial={{
        crop: { x: 0.1, y: 0.2, width: 0.3, height: 0.4 },
        focalPoint: { x: 0.25, y: 0.75 },
        focalMode: 'manual',
        rotate: 0,
        flipH: false,
        flipV: false,
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const before = cropPixels(canvasElement)
    const rotate = canvas.getByRole('button', { name: /rotate right/iu })
    await userEvent.click(rotate)
    await userEvent.click(rotate)
    await userEvent.click(rotate)
    await userEvent.click(rotate)
    await waitFor(() => {
      expect(cropPixels(canvasElement)).toEqual(before)
    })
  },
})

/** Flipping the same axis twice returns to the original orientation. */
export const FlipToggles = meta.story({
  render: () => <ImageEditorHarness />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const flip = canvas.getByRole('button', { name: /flip horizontally/iu })
    await userEvent.click(flip)
    await userEvent.click(flip)
    expect(cropPixels(canvasElement)).toMatchObject({
      width: 4000,
      height: 3000,
    })
  },
})

/** Choosing a preset re-fits the crop around its current centre. */
export const AspectPreset = meta.story({
  render: () => <ImageEditorHarness />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('combobox', { name: /aspect/iu }))
    await userEvent.click(
      await within(document.body).findByRole('option', {
        name: /widescreen/iu,
      }),
    )
    await waitFor(() => {
      const { width, height } = cropPixels(canvasElement)
      expect(width / height).toBeCloseTo(16 / 9, 1)
    })
  },
})

/** The focal point is keyboard-operable through a labelled range in source pixels. */
export const FocalPointKeyboard = meta.story({
  render: () => <ImageEditorHarness />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const slider = canvas.getByRole('slider', {
      name: /focus point horizontal/iu,
    })
    const before = Number((slider as HTMLInputElement).value)
    slider.focus()
    expect(slider).toHaveFocus()
    fireEvent.change(slider, { target: { value: String(before + 40) } })
    await waitFor(() => {
      expect(
        Number(
          (
            canvas.getByRole('slider', {
              name: /focus point horizontal/iu,
            }) as HTMLInputElement
          ).value,
        ),
      ).toBe(before + 40)
    })
  },
})

/**
 * The toolbar is a single tab stop with arrow-key navigation, so tabbing past
 * it lands on the crop controls rather than on seven separate buttons.
 */
export const KeyboardNavigation = meta.story({
  render: () => <ImageEditorHarness />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const toolbar = canvas.getByRole('toolbar')
    // The aspect select keeps its own tab stop; the icon buttons rove as one.
    const items = [...toolbar.querySelectorAll('button')].filter(
      (el) => el.getAttribute('role') !== 'combobox',
    )
    expect(items.filter((el) => el.tabIndex === 0)).toHaveLength(1)

    const rotateLeft = canvas.getByRole('button', { name: /rotate left/iu })
    rotateLeft.focus()
    await userEvent.keyboard('{ArrowRight}')
    await waitFor(() => {
      expect(
        canvas.getByRole('button', { name: /rotate right/iu }),
      ).toHaveFocus()
    })

    const cropWidth = canvas.getByRole('slider', { name: /crop width/iu })
    expect(cropWidth.tabIndex).toBe(0)

    // The aspect select, the toolbar buttons as one roving stop, four crop
    // ranges, and the focus point as one roving stop.
    const stops = [
      ...canvasElement.querySelectorAll<HTMLElement>('button,input'),
    ].filter((el) => el.tabIndex >= 0)
    expect(stops).toHaveLength(7)
    expect(items.filter((el) => el.tabIndex === 0)).toHaveLength(1)

    cropWidth.focus()
    await waitFor(() => {
      const lit = [
        ...canvasElement.querySelectorAll<HTMLElement>('[data-display-anchor]'),
      ]
        .filter((el) => !['1', 'none'].includes(getComputedStyle(el).scale))
        .map((el) => el.dataset['displayAnchor'])
      expect(lit).toEqual(['e'])
    })
  },
})

/** Pressing Escape mid-drag restores the value the drag started from. */
export const EscapeCancelsDrag = meta.story({
  render: () => <ImageEditorHarness />,
  play: async ({ canvasElement }) => {
    const rect = frameRect(canvasElement)
    const handle = canvasElement.querySelector('[data-display-anchor="se"]')!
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
    await waitFor(() => {
      expect(cropPixels(canvasElement).width).toBe(2000)
    })
    await userEvent.keyboard('{Escape}')
    await waitFor(() => {
      expect(cropPixels(canvasElement).width).toBe(4000)
    })
  },
})

/** Disabled hides every interaction; the ranges report themselves as disabled. */
export const Disabled = meta.story({
  render: () => <ImageEditorHarness disabled />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    for (const slider of canvas.getAllByRole('slider')) {
      expect(slider).toBeDisabled()
    }
  },
})
