'use client'

import { expect, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { Editor } from '#editor'

import { getActiveEditorStore } from '../editor-store-context.js'
import { getNodeScreenPosition } from '../utils.js'
import { createTextDoc, textComponents } from './text-nodes.story-fixtures.js'

const doc = createTextDoc()

const meta = preview.meta({
  title: 'Editor/Context Menu',
  parameters: {
    layout: 'fullscreen',
  },
})

export const ContextMenuSelectsNode = meta.story({
  render: () => (
    <>
      <Editor registry={textComponents} doc={doc} />
    </>
  ),
  play: async ({ canvasElement, userEvent }) => {
    const canvas = within(canvasElement)
    const nodeIds = doc.getChildren('root')

    const trigger = await waitFor(() =>
      canvas.getByTestId('canvas-context-menu'),
    )

    await userEvent.pointer({ target: trigger, keys: '[MouseRight>]' })

    await waitFor(() => {
      const state = getActiveEditorStore().getState()
      expect(state.selectedNodeId).toBeNull()
    })

    const iframe = canvas.getByTestId<HTMLIFrameElement>('canvas-iframe')
    const canvasContent = canvas.getByTestId<HTMLDivElement>(
      'infinite-canvas-content',
    )

    const firstPos = await waitFor(() => {
      const pos = getNodeScreenPosition(canvasContent, iframe, nodeIds[0]!)
      expect(pos).toBeTruthy()
      return pos!
    })

    await userEvent.pointer([
      { target: trigger, coords: firstPos },
      { target: trigger, coords: firstPos, keys: '[MouseRight>]' },
    ])

    await waitFor(() => {
      expect(getActiveEditorStore().getState().selectedNodeId).toBe(nodeIds[0])
    })

    await userEvent.keyboard('{Escape}')

    const secondPos = getNodeScreenPosition(canvasContent, iframe, nodeIds[1]!)!

    await userEvent.pointer([
      { target: trigger, coords: secondPos },
      { target: trigger, coords: secondPos, keys: '[MouseRight>]' },
    ])

    await waitFor(() => {
      expect(getActiveEditorStore().getState().selectedNodeId).toBe(nodeIds[1])
    })
  },
})
