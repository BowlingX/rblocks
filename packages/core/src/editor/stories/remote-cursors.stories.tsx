'use client'

import { expect, fireEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { getRenderedScale } from '#ui/canvas'

import { getNodeScreenPosition } from '../utils.js'
import {
  CollabEditorStory,
  createBannerDoc,
  getActiveAwareness,
} from './collab.story-fixtures.js'
import { awaitCanvasReady } from './dnd-test-utils.js'

const meta = preview.meta({
  title: 'Editor/Remote Cursors',
  parameters: { layout: 'fullscreen' },
  render: ({ doc }) => <CollabEditorStory doc={doc} />,
})

const publisherDoc = createBannerDoc()

/** Moving the pointer over the canvas publishes the node under it and the share of its box; leaving the canvas publishes null. */
export const PublishesPointerAwareness = meta.story({
  args: { doc: publisherDoc },
  play: async ({ canvasElement }) => {
    const [bannerId] = publisherDoc.getChildren('root')
    const { iframe, canvasContent } = await awaitCanvasReady(
      canvasElement,
      bannerId!,
    )

    const target = getNodeScreenPosition(canvasContent, iframe, bannerId!)!
    await fireEvent.pointerMove(canvasContent, {
      clientX: target.x,
      clientY: target.y,
    })

    await waitFor(() => {
      expect(getActiveAwareness().getLocalState()?.['pointer']).toEqual({
        frame: iframe.clientWidth,
        node: bannerId,
        x: expect.closeTo(0.5, 2),
        y: expect.closeTo(0.5, 2),
        doc: 'root',
      })
    })

    await fireEvent.pointerMove(document.body, { clientX: 2, clientY: 2 })
    await waitFor(() => {
      expect(getActiveAwareness().getLocalState()?.['pointer']).toBeNull()
    })
  },
})

const rendererDoc = createBannerDoc()

/**
 * A remote pointer renders as a colored cursor with a name chip. Its screen
 * position tracks the canvas zoom while the chip keeps a constant on-screen
 * size (counter-scaled glyph).
 */
export const TracksZoomWithConstantSize = meta.story({
  args: { doc: rendererDoc },
  play: async ({ canvasElement }) => {
    const [bannerId] = rendererDoc.getChildren('root')
    const { iframe, canvasContent } = await awaitCanvasReady(
      canvasElement,
      bannerId!,
    )
    const canvas = within(canvasElement)

    getActiveAwareness().setRemoteState(99, {
      user: { name: 'Remote User', color: '#123456' },
      pointer: { frame: 1024, node: null, x: 100, y: 50, doc: 'root' },
    })

    const chip = await waitFor(() => canvas.getByText('Remote User'))
    const cursor = chip.parentElement!.parentElement!

    const initialScale = getRenderedScale(canvasContent)
    const initialChipHeight = chip.getBoundingClientRect().height

    await waitFor(() => {
      const rect = iframe.getBoundingClientRect()
      expect(cursor.getBoundingClientRect().left).toBeCloseTo(
        rect.left + 100 * initialScale,
        0,
      )
      expect(cursor.getBoundingClientRect().top).toBeCloseTo(
        rect.top + 50 * initialScale,
        0,
      )
    })

    const root = canvas.getByTestId('infinite-canvas-root')
    const rootRect = root.getBoundingClientRect()
    await fireEvent.wheel(root, {
      ctrlKey: true,
      deltaY: -300,
      clientX: rootRect.width / 2,
      clientY: rootRect.height / 2,
    })

    await waitFor(() => {
      const scale = getRenderedScale(canvasContent)
      expect(scale).toBeGreaterThan(initialScale * 1.05)
      const rect = iframe.getBoundingClientRect()
      const cursorRect = cursor.getBoundingClientRect()
      expect(cursorRect.left).toBeCloseTo(rect.left + 100 * scale, 0)
      expect(cursorRect.top).toBeCloseTo(rect.top + 50 * scale, 0)
      expect(chip.getBoundingClientRect().height).toBeCloseTo(
        initialChipHeight,
        0,
      )
    })

    getActiveAwareness().setRemoteState(99, null)
    await waitFor(() => {
      expect(canvas.queryByText('Remote User')).toBeNull()
    })
  },
})

const widthsDoc = createBannerDoc()

/** A pointer over a node shows in the frame closest in width to the one it is over, at the same share of the node. */
export const FollowsNodeAcrossWidths = meta.story({
  args: { doc: widthsDoc },
  play: async ({ canvasElement }) => {
    const [bannerId] = widthsDoc.getChildren('root')
    const { canvasContent } = await awaitCanvasReady(canvasElement, bannerId!)
    const canvas = within(canvasElement)
    const frames = [...canvasContent.querySelectorAll('iframe')]
    const showsPointerOver = (frame: number, width: number) => {
      const iframe = frames.find(({ clientWidth }) => clientWidth === width)!
      getActiveAwareness().setRemoteState(98, {
        user: { name: 'Other Width', color: '#123456' },
        pointer: { frame, node: bannerId, x: 0.5, y: 0.5, doc: 'root' },
      })
      return waitFor(() => {
        const target = getNodeScreenPosition(canvasContent, iframe, bannerId!)!
        const cursor =
          canvas.getByText('Other Width').parentElement!.parentElement!
        const { left, top } = cursor.getBoundingClientRect()
        expect(left).toBeCloseTo(target.x, 0)
        expect(top).toBeCloseTo(target.y, 0)
      })
    }

    await showsPointerOver(1440, 1024)
    await showsPointerOver(320, 375)
    getActiveAwareness().setRemoteState(98, null)
  },
})
