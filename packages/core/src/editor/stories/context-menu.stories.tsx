'use client'

import type { Meta, StoryObj } from '@storybook/react-vite'

import { expect, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import type { SchemaRegistry } from '#cms'

import { type ComponentRegistry, createPageDocument } from '#cms'
import { Editor, useEditorStore } from '#editor'
import { defineComponent, field } from '#schema'

import { getNodeScreenPosition } from '../utils.js'

const textSchema = defineComponent({
  type: 'text',
  displayLabel: 'Text',
  props: field.object({
    content: field.string(),
  }),
  defaultValues: () => ({ content: '' }),
})

const storyRegistry = {
  text: textSchema,
} satisfies SchemaRegistry

function Text({ content }: { content: string }) {
  return (
    <div
      style={{
        padding: 16,
        background: '#f3f4f6',
        margin: 8,
        borderRadius: 8,
      }}
    >
      {content}
    </div>
  )
}

const storyComponentRegistry: ComponentRegistry<typeof storyRegistry> = {
  text: { schema: textSchema, component: Text },
}

function createDoc() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: storyRegistry })
  doc.addNode('root', 'text', { content: 'First node' })
  doc.addNode('root', 'text', { content: 'Second node' })
  doc.addNode('root', 'text', { content: 'Third node' })
  return doc
}

const doc = createDoc()

const meta: Meta = {
  title: 'Editor/Context Menu',
  parameters: {
    layout: 'fullscreen',
  },
}

export default meta

type Story = StoryObj

export const ContextMenuSelectsNode: Story = {
  render: () => (
    <>
      <Editor registry={storyComponentRegistry} doc={doc} />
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
      const state = useEditorStore.getState()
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
      expect(useEditorStore.getState().selectedNodeId).toBe(nodeIds[0])
    })

    await userEvent.keyboard('{Escape}')

    const secondPos = getNodeScreenPosition(canvasContent, iframe, nodeIds[1]!)!

    await userEvent.pointer([
      { target: trigger, coords: secondPos },
      { target: trigger, coords: secondPos, keys: '[MouseRight>]' },
    ])

    await waitFor(() => {
      expect(useEditorStore.getState().selectedNodeId).toBe(nodeIds[1])
    })
  },
}
