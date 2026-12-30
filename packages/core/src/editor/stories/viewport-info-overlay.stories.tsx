'use client'

import {
  expect,
  fireEvent,
  fn,
  userEvent,
  waitFor,
  within,
} from 'storybook/test'

import preview from '#.storybook/preview'
import { centerOf } from '#ui/__fixtures__/pointer-events.js'
import { DEFAULT_FRAMES } from '#viewport'

import { getActiveEditorStore } from '../editor-store-context.js'
import { Editor } from '../editor.js'
import { getSelectionInfo } from '../selection.js'
import { getScale } from '../utils.js'
import { createBannerDoc } from './collab.story-fixtures.js'
import { storyComponentRegistry } from './dnd.story-fixtures.js'

const playSpy = fn()

/**
 * Screen-space viewport bars above each canvas frame, sized to the frame and
 * hidden while the canvas transforms.
 */
const meta = preview.meta({
  title: 'Editor/ViewportInfo',
  parameters: { layout: 'fullscreen' },
  beforeEach: () => () => localStorage.clear(),
})

const doc = createBannerDoc()

const waitForRestingCanvas = () =>
  waitFor(() =>
    expect(getActiveEditorStore().getState().isCanvasTransforming).toBe(false),
  )

export const BarsAboveFrames = meta.story({
  render: () => (
    <Editor registry={storyComponentRegistry} doc={doc} onPlay={playSpy} />
  ),
  play: async ({ canvasElement }) => {
    playSpy.mockClear()
    const canvas = within(canvasElement)

    await waitFor(
      () => {
        expect(canvas.getByText('Desktop')).toBeVisible()
        expect(canvas.getByText('Mobile')).toBeVisible()
      },
      { timeout: 10_000 },
    )

    const iframe = canvas.getByTestId('canvas-iframe')
    const container = iframe.closest<HTMLElement>('[data-ready]')!
    const bar = canvas
      .getByText('Desktop')
      .closest<HTMLElement>('[data-canvas-overlay]')!
    const barRect = bar.getBoundingClientRect()
    const frameRect = container.getBoundingClientRect()
    expect(Math.abs(barRect.width - frameRect.width)).toBeLessThanOrEqual(1)
    expect(barRect.bottom).toBeLessThanOrEqual(frameRect.top + 1)

    await userEvent.click(
      canvas.getByRole('button', { name: 'Preview Mobile viewport' }),
    )
    expect(playSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ viewport: 'mobile', width: 375 }),
    )

    await userEvent.click(
      canvas.getByRole('button', { name: 'Preview Desktop viewport' }),
    )
    expect(playSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ viewport: 'desktop', width: 1024 }),
    )
  },
})

function frameWidths(canvasElement: HTMLElement) {
  return Array.from(
    canvasElement.querySelectorAll('iframe'),
    (iframe) => iframe.clientWidth,
  )
}

function viewportHeightOf(iframe: HTMLIFrameElement) {
  return iframe.contentDocument!.documentElement.style.getPropertyValue(
    '--rblocks-viewport-height',
  )
}

async function pickDevice(name: string) {
  const body = within(document.body)
  await userEvent.click(await body.findByRole('combobox', { name: 'Devices' }))
  await userEvent.click(await body.findByRole('option', { name }))
}

/** The width of a frame opens its controls; the + adds the viewport that is missing. */
export const ChangingBreakpoints = meta.story({
  render: () => <Editor registry={storyComponentRegistry} doc={doc} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)

    await userEvent.click(
      await canvas.findByRole(
        'button',
        { name: 'Change width of Mobile' },
        { timeout: 10_000 },
      ),
    )
    const width = await body.findByRole('textbox', { name: 'Width of Mobile' })
    await waitFor(() => expect(width).toHaveFocus())
    await pickDevice('iPhone Pro Max 440')
    await waitFor(() => expect(frameWidths(canvasElement)).toEqual([1024, 440]))
    expect(canvas.getByText('iPhone Pro Max')).toBeVisible()

    await userEvent.clear(width)
    await userEvent.type(width, '100{Enter}')
    await waitFor(() => expect(frameWidths(canvasElement)).toEqual([1024, 240]))
    expect(width).toHaveValue('240')
    expect(width).toHaveFocus()
    await userEvent.clear(width)
    await userEvent.type(width, '{Enter}')
    expect(width).toHaveValue('240')
    await userEvent.clear(width)
    await userEvent.type(width, '820{Enter}')
    await waitFor(() => expect(frameWidths(canvasElement)).toEqual([1024, 820]))
    expect(canvas.getByText('iPad Air 11″')).toBeVisible()
    await userEvent.keyboard('{Escape}')

    await userEvent.click(canvas.getByRole('button', { name: 'Add Mobile' }))
    await waitFor(() =>
      expect(frameWidths(canvasElement)).toEqual([1024, 820, 375]),
    )
    expect(
      canvas.queryByRole('button', { name: /^Add (?!component)/u }),
    ).toBeNull()

    await userEvent.click(
      canvas.getByRole('button', { name: 'Change width of Desktop' }),
    )
    const remove = await body.findByRole('button', {
      name: 'Remove breakpoint',
    })
    await waitForRestingCanvas()
    await userEvent.click(remove)
    await waitFor(() => expect(frameWidths(canvasElement)).toEqual([820, 375]))
  },
})

/** A popover hides while the canvas moves, keeps the focus and stands beside its button again after. */
export const PopoverHidesWhileMoving = meta.story({
  render: () => <Editor registry={storyComponentRegistry} doc={doc} />,
  play: async ({ canvasElement }) => {
    const button = await within(canvasElement).findByRole(
      'button',
      { name: 'Change width of Desktop' },
      { timeout: 10_000 },
    )
    await waitForRestingCanvas()
    await userEvent.click(button)
    const popup = await within(document.body).findByRole('dialog')
    const width = within(popup).getByRole('textbox')
    await waitFor(() => expect(width).toHaveFocus())
    const below = () =>
      popup.getBoundingClientRect().top - button.getBoundingClientRect().top
    const [opened, { x }] = [below(), popup.getBoundingClientRect()]

    const canvas = within(canvasElement).getByTestId('infinite-canvas-root')
    fireEvent.wheel(canvas, { deltaX: -60, deltaY: -40 })
    await waitFor(() => expect(popup).not.toBeVisible())
    await expect(width).toHaveFocus()

    await waitForRestingCanvas()
    await waitFor(() => expect(popup).toBeVisible())
    await waitFor(() =>
      expect(Math.abs(below() - opened)).toBeLessThanOrEqual(1),
    )
    expect(popup.getBoundingClientRect().x).toBeGreaterThan(x + 50)
  },
})

/** A drag on a frame's right edge resizes it live, in the viewport it has, takes a device's width nearby and stores the width it ends at. */
export const DraggingAnEdge = meta.story({
  render: () => <Editor registry={storyComponentRegistry} doc={doc} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const edge = await canvas.findByRole(
      'slider',
      { name: 'Width of Mobile' },
      { timeout: 10_000 },
    )
    const scale = getScale(getActiveEditorStore().getState())
    const { left } = edge.getBoundingClientRect()
    const center = centerOf(edge)
    const at = (dragged: number) => ({
      pointerId: 1,
      clientX: center.x + dragged * scale,
      clientY: center.y,
    })
    const stored = () => localStorage.getItem('rblocks.canvas-frames')

    fireEvent.pointerDown(edge, at(0))
    fireEvent.pointerMove(edge, at(125))
    await waitFor(() => expect(frameWidths(canvasElement)).toEqual([1024, 500]))
    const mobile = canvasElement.querySelectorAll('iframe')[1]!
    const frame = mobile.getBoundingClientRect()
    const dragged = edge.getBoundingClientRect()
    expect(Math.abs(dragged.left - left - 125 * scale)).toBeLessThanOrEqual(1)
    expect(dragged.left).toBeLessThan(frame.right)
    expect(stored()).toBeNull()

    fireEvent.pointerMove(edge, at(396))
    await waitFor(() => expect(frameWidths(canvasElement)).toEqual([1024, 768]))
    expect(canvas.getByText('Tablet')).toBeVisible()
    expect(viewportHeightOf(mobile)).toBe('812px')
    await userEvent.keyboard('{Escape}')
    expect(frameWidths(canvasElement)).toEqual([1024, 375])

    fireEvent.pointerDown(edge, at(0))
    fireEvent.pointerUp(edge, at(-1000))
    expect(frameWidths(canvasElement)).toEqual([1024, 240])
    expect(stored()).toContain('"width":240')

    fireEvent.pointerDown(edge, at(0))
    fireEvent.pointerMove(edge, at(60))
    fireEvent.pointerCancel(edge, { pointerId: 1, clientX: 0, clientY: 0 })
    expect(frameWidths(canvasElement)).toEqual([1024, 300])

    edge.focus()
    await userEvent.keyboard('{ArrowRight}')
    await waitFor(() => expect(frameWidths(canvasElement)).toEqual([1024, 310]))
  },
})

/** A selection stays on its node as the frame beside it gets another width. */
export const SelectionFollowsItsFrame = meta.story({
  render: () => <Editor registry={storyComponentRegistry} doc={doc} />,
  play: async ({ canvasElement }) => {
    const nodeId = doc.getChildren('root')[0]!
    const state = () => getActiveEditorStore().getState()
    const nodeInMobile = () =>
      getSelectionInfo(state(), [...state().iframes.keys()][1]!, nodeId)
    const width = await within(canvasElement).findByRole(
      'button',
      { name: 'Change width of Desktop' },
      { timeout: 10_000 },
    )
    await waitFor(() => expect(nodeInMobile()).toBeTruthy())
    state().setSelected(nodeInMobile())
    const before = state().selectedRect!.left

    await userEvent.click(width)
    await pickDevice('Laptop L 1440')
    await waitFor(() => {
      expect(state().selectedRect!.left).toBeGreaterThan(before + 1)
      expect(state().selectedRect).toEqual(nodeInMobile()!.rect)
    })
  },
})

/** A frame that takes the place of a removed one comes into view. */
export const AddingAfterRemoving = meta.story({
  render: () => <Editor registry={storyComponentRegistry} doc={doc} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)
    const pick = async (viewport: string, control: string) => {
      await userEvent.click(
        await canvas.findByRole(
          'button',
          { name: `Change width of ${viewport}` },
          { timeout: 10_000 },
        ),
      )
      await userEvent.click(await body.findByRole('button', { name: control }))
    }

    await pick('Mobile', 'Remove breakpoint')
    await waitFor(() => expect(frameWidths(canvasElement)).toEqual([1024]))
    await userEvent.click(
      canvas.getByRole('button', { name: 'Add breakpoint' }),
    )
    await userEvent.click(await body.findByRole('menuitem', { name: 'Tablet' }))
    await waitFor(() => expect(frameWidths(canvasElement)).toEqual([1024, 768]))
    await waitFor(() => {
      const added = canvasElement.querySelectorAll('iframe')[1]!
      const { left, right } = added.getBoundingClientRect()
      expect(left).toBeGreaterThanOrEqual(0)
      expect(right).toBeLessThanOrEqual(window.innerWidth)
    })
  },
})

/** Fixed frames have a width and no controls. */
export const FixedFrames = meta.story({
  render: () => (
    <Editor
      registry={storyComponentRegistry}
      doc={doc}
      fixedFrames={DEFAULT_FRAMES}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const width = await canvas.findByText('1024', {}, { timeout: 10_000 })
    await waitFor(() => expect(width).toBeVisible())
    expect(canvas.queryByRole('button', { name: /width/u })).toBeNull()
    expect(canvas.queryByRole('button', { name: 'Add Tablet' })).toBeNull()
    expect(canvas.queryByRole('slider', { name: /^Width of/u })).toBeNull()
  },
})
