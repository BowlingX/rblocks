import { expect, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { VIEWPORT_WIDTHS } from '#ui/viewport-presets'

import { CanvasSkeleton } from './canvas-skeleton.js'

const meta = preview.meta({
  title: 'Editor/CanvasSkeleton',
  component: CanvasSkeleton,
  parameters: { layout: 'fullscreen' },
  args: { framePadding: () => ({ top: 88, right: 16, bottom: 16, left: 16 }) },
  decorators: [
    (Story) => (
      <div style={{ position: 'relative', height: '100vh' }}>
        <Story />
      </div>
    ),
  ],
})

async function measurePage(canvasElement: HTMLElement) {
  const skeleton = await within(canvasElement).findByRole('status', {
    name: 'Loading document',
  })
  const page = skeleton.firstElementChild as HTMLElement
  return { safeArea: skeleton.getBoundingClientRect(), page }
}

/** On a wide canvas the skeleton page stops at the desktop preset width and centers, like the primary frame. */
export const Default = meta.story({
  play: async ({ canvasElement }) => {
    const { safeArea, page } = await measurePage(canvasElement)
    const rect = page.getBoundingClientRect()
    await expect(rect.width).toBe(VIEWPORT_WIDTHS.desktop)
    await expect(rect.left - safeArea.left).toBeGreaterThan(0)
    await expect(rect.left - safeArea.left).toBeCloseTo(
      safeArea.right - rect.right,
      0,
    )
  },
})

/** On a canvas narrower than the desktop preset the skeleton page fills the padded area. */
export const NarrowCanvas = meta.story({
  globals: { viewport: { value: 'tablet' } },
  play: async ({ canvasElement }) => {
    const { safeArea, page } = await measurePage(canvasElement)
    await expect(safeArea.width).toBeLessThan(VIEWPORT_WIDTHS.desktop)
    await expect(page.getBoundingClientRect().width).toBe(safeArea.width)
  },
})
