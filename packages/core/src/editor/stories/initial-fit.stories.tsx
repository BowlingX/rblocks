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

      const rect = content.getBoundingClientRect()
      const leftSidebar = document
        .querySelector('[data-position="left"]')!
        .getBoundingClientRect()
      const rightSidebar = document
        .querySelector('[data-position="right"]')!
        .getBoundingClientRect()
      expect(rect.left).toBeGreaterThanOrEqual(leftSidebar.right)
      expect(rect.right).toBeLessThanOrEqual(rightSidebar.left)
    })
  },
})
