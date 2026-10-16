'use client'

// fallow-ignore-file code-duplication
// story demo shares node setup with document.spec.ts by coincidence

import { expect, userEvent, within } from 'storybook/test'
import * as Y from 'yjs'

import type { SchemaRegistry } from '#cms/document.js'

import preview from '#.storybook/preview'
import { createPageDocument } from '#cms'
import { SymbolTrashContext } from '#cms/symbol-tree'
import { defineComponent, field } from '#schema'
import { Menu } from '#ui/menu'

import { EditorCanvasProvider } from '../canvas/editor-canvas-context.js'
import { useNodeClipboardStore } from '../clipboard/node-clipboard-store.js'
import { DocumentNavigation } from '../document-navigation.js'
import { getActiveEditorStore } from '../editor-store-context.js'
import { NodeActionsMenuItems } from '../node-actions/node-actions-menu.js'

const textSchema = defineComponent({
  type: 'text',
  displayLabel: 'Text',
  props: field.object({
    content: field.string(),
  }),
  defaultValues: () => ({ content: '' }),
})

const stackSchema = defineComponent({
  type: 'stack',
  displayLabel: 'Stack',
  props: field.object({
    gap: field.number(),
  }),
  defaultValues: () => ({ gap: 0 }),
  slots: {
    children: { label: 'Children' },
  },
})

const storyRegistry = {
  text: textSchema,
  stack: stackSchema,
} satisfies SchemaRegistry

function createDoc() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: storyRegistry })

  doc.addNode('root', 'text', { content: 'Simple text node' })

  const stackId = doc.addNode('root', 'stack', { gap: 8 })
  doc.addNode(`${stackId}:children`, 'text', { content: 'Child 1' })
  doc.addNode(`${stackId}:children`, 'text', { content: 'Child 2' })

  const symbolSource = doc.addNode('root', 'text', {
    content: 'Symbol content',
  })
  doc.createSymbolFromNode(symbolSource)

  return doc
}

let doc = createDoc()

function MenuForNode({ nodeId, label }: { nodeId: string; label: string }) {
  return (
    <Menu.Root>
      <Menu.Trigger
        style={{
          padding: '6px 12px',
          border: '1px solid #e5e7eb',
          borderRadius: 6,
          background: '#fff',
          cursor: 'pointer',
          fontSize: 13,
        }}
      >
        {label}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup>
            <NodeActionsMenuItems doc={doc} nodeId={nodeId} />
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

const meta = preview.meta({
  title: 'Editor/Node Actions Menu',
  parameters: {
    layout: 'centered',
  },
  beforeEach: () => {
    doc = createDoc()
    useNodeClipboardStore.getState().clear()
  },
})

export const Default = meta.story({
  render: () => {
    const rootChildren = doc.getChildren('root')
    const [textId, stackId, symbolRefId] = rootChildren

    return (
      <EditorCanvasProvider>
        <DocumentNavigation
          doc={doc}
          registry={{
            text: { schema: textSchema, component: () => null },
            stack: { schema: stackSchema, component: () => null },
          }}
        >
          <div style={{ display: 'flex', gap: 12 }}>
            <MenuForNode nodeId={textId!} label="Text Node" />
            <MenuForNode nodeId={stackId!} label="Stack (with children)" />
            <MenuForNode nodeId={symbolRefId!} label="Symbol Ref" />
          </div>
        </DocumentNavigation>
      </EditorCanvasProvider>
    )
  },
})

const trashAll = () => true

/** A ref to a symbol in the trash can be neither opened for editing nor unlinked. */
export const SymbolInTrash = meta.story({
  ...Default.input,
  decorators: [
    (Story) => (
      <SymbolTrashContext value={trashAll}>
        <Story />
      </SymbolTrashContext>
    ),
  ],
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)

    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Symbol Ref' }),
    )
    await expect(
      await body.findByRole('menuitem', { name: 'Unlink Symbol' }),
    ).toHaveAttribute('aria-disabled', 'true')
    await expect(
      body.queryByRole('menuitem', { name: 'Edit Symbol' }),
    ).toBeNull()
  },
})

/** Copy on one node and Paste on another inserts the copy right after the second. */
export const CopyPaste = meta.story({
  ...Default.input,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    const [, stackId] = doc.getChildren('root')

    await userEvent.click(canvas.getByRole('button', { name: 'Text Node' }))
    await userEvent.click(await body.findByRole('menuitem', { name: /^Copy/u }))
    await userEvent.click(
      canvas.getByRole('button', { name: 'Stack (with children)' }),
    )
    await userEvent.click(
      await body.findByRole('menuitem', { name: /^Paste/u }),
    )

    const children = doc.getChildren('root')
    const pasted = children[children.indexOf(stackId!) + 1]!
    await expect(doc.getNodeProps(pasted)).toMatchObject({
      content: 'Simple text node',
    })
  },
})

/** Move items reorder siblings; Insert ▸ Inside… requests the add-component popover for that slot. */
export const MoveAndInsert = meta.story({
  ...Default.input,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    const [textId, stackId, symbolRefId] = doc.getChildren('root')

    await userEvent.click(canvas.getByRole('button', { name: 'Text Node' }))
    await expect(
      await body.findByRole('menuitem', { name: /^Move up/u }),
    ).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(body.getByRole('menuitem', { name: /^Move down/u }))
    await expect(doc.getChildren('root')).toEqual([
      stackId,
      textId,
      symbolRefId,
    ])

    await userEvent.click(
      canvas.getByRole('button', { name: 'Stack (with children)' }),
    )
    await userEvent.click(await body.findByRole('menuitem', { name: 'Insert' }))
    await userEvent.click(
      await body.findByRole('menuitem', { name: 'Inside…' }),
    )
    await expect(getActiveEditorStore().getState().addComponent).toEqual({
      open: true,
      target: { nodeId: stackId, position: 'inside', slotName: 'children' },
    })
  },
})
