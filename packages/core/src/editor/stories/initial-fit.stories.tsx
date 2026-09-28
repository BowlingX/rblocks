'use client'

import { expect, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { getRenderedScale } from '#ui/canvas'

import { Editor } from '../editor.js'
import { createBannerDoc } from './collab.story-fixtures.js'
import { storyComponentRegistry } from './dnd.story-fixtures.js'

const meta = preview.meta({
  title: 'Editor/Initial Fit',
  parameters: { layout: 'fullscreen' },
})

const doc = createBannerDoc()

/** The horizontal span between the left and right sidebars. */
function sidebarGap() {
  const left = document.querySelector('[data-position="left"]')!
  const right = document.querySelector('[data-position="right"]')!
  return {
    left: left.getBoundingClientRect().right,
    right: right.getBoundingClientRect().left,
  }
}

function expectBetweenSidebars(rect: DOMRect) {
  const gap = sidebarGap()
  expect(rect.left).toBeGreaterThanOrEqual(gap.left)
  expect(rect.right).toBeLessThanOrEqual(gap.right)
}

/**
 * `initialView="fit"` zooms the first view out until both canvas pages fit
 * the safe area between the sidebars, instead of opening at 100%.
 */
export const FitsAllPagesOnMount = meta.story({
  render: () => (
    <Editor registry={storyComponentRegistry} doc={doc} initialView="fit" />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const content = await waitFor(() =>
      canvas.getByTestId<HTMLDivElement>('infinite-canvas-content'),
    )

    await waitFor(() => {
      const scale = getRenderedScale(content)
      expect(scale).toBeLessThan(1)
      expect(scale).toBeGreaterThan(0.05)
      expectBetweenSidebars(content.getBoundingClientRect())
    })
  },
})

/**
 * By default the first view scales the primary page to the width between the
 * sidebars (never above 100%), with its viewport label in view.
 */
export const FitsPrimaryPageWidthByDefault = meta.story({
  render: () => <Editor registry={storyComponentRegistry} doc={doc} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const page = await canvas.findByTestId('canvas-iframe')
    const label = await canvas.findByText('1024')

    await waitFor(() => {
      const rect = page.getBoundingClientRect()
      expectBetweenSidebars(rect)
      const gap = sidebarGap()
      expect(rect.width).toBeGreaterThan((gap.right - gap.left) * 0.9)
      expect(label.getBoundingClientRect().top).toBeGreaterThanOrEqual(0)
    })
  },
})
