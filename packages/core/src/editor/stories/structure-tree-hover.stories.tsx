'use client'

import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { Editor } from '#editor'

import { getActiveEditorStore } from '../editor-store-context.js'
import { createBannerDoc } from './collab.story-fixtures.js'
import { awaitCanvasReady } from './dnd-test-utils.js'
import { storyComponentRegistry } from './dnd.story-fixtures.js'

function nextFrames() {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve))
  })
}

const meta = preview.meta({
  title: 'Editor/Structure Tree Hover',
  parameters: { layout: 'fullscreen' },
  render: ({ doc }: { doc: ReturnType<typeof createBannerDoc> }) => (
    <Editor registry={storyComponentRegistry} doc={doc} />
  ),
})

/**
 * Regression: hover set from a structure tree row is resolved by node id, not
 * by a canvas hit-test. A canvas write reflows the iframe and notifies the
 * layout observer, which must re-measure that hover instead of hit-testing the
 * pointer — which sits on the sidebar and would miss, clearing the overlay.
 */
export const TreeHoverSurvivesCanvasWrites = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: { doc: createBannerDoc('Section A') },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    const [bannerId, sectionId] = doc.getChildren('root')

    const { iframe } = await awaitCanvasReady(canvasElement, sectionId!)

    await userEvent.hover(
      await within(canvasElement).findByRole('treeitem', {
        name: /^Section A/u,
      }),
    )
    await waitFor(() => {
      expect(getActiveEditorStore().getState().hoveredNodeId).toBe(sectionId)
    })

    const grownText = 'Banner text that grows the block '.repeat(20)
    doc.setNodeField(bannerId!, 'text', grownText)
    await waitFor(() => {
      expect(iframe.contentDocument?.body.textContent).toContain(grownText)
    })
    await nextFrames()

    expect(getActiveEditorStore().getState().hoveredNodeId).toBe(sectionId)
  },
})
