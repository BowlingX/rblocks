'use client'

import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'

import { Editor } from '../editor.js'
import { createBannerDoc } from './collab.story-fixtures.js'
import { storyComponentRegistry } from './dnd.story-fixtures.js'

const playSpy = fn()

/**
 * Screen-space viewport bars above each canvas frame: play button, preset
 * name and width, sized to the frame and hidden while the canvas transforms.
 */
const meta = preview.meta({
  title: 'Editor/ViewportInfo',
  parameters: { layout: 'fullscreen' },
})

const doc = createBannerDoc()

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
    expect(playSpy).toHaveBeenLastCalledWith('mobile')

    await userEvent.click(
      canvas.getByRole('button', { name: 'Preview Desktop viewport' }),
    )
    expect(playSpy).toHaveBeenLastCalledWith('desktop')
  },
})
