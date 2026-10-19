import { expect, fn, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'

import { TreeNodeActions } from './tree-node-actions.js'

const onDelete = fn()
const onEdit = fn()
const onDuplicate = fn()
const onHistory = fn()
const onReferencedBy = fn()
const onOpenSite = fn()
const spies = [
  onDelete,
  onEdit,
  onDuplicate,
  onHistory,
  onReferencedBy,
  onOpenSite,
]

const meta = preview.meta({
  title: 'Editor/Sidebar/TreeNodeActions',
  component: TreeNodeActions,
  beforeEach: () => {
    for (const spy of spies) spy.mockClear()
  },
})

async function choose(canvasElement: HTMLElement, name: string) {
  const body = within(canvasElement.ownerDocument.body)
  await userEvent.click(
    within(canvasElement).getByRole('button', { name: 'Node actions' }),
  )
  await userEvent.click(await body.findByRole('menuitem', { name }))
}

/** Documents offer site preview, duplication, history and references next to edit and delete. */
export const Document = meta.story({
  render: () => (
    <TreeNodeActions
      nodeId="node-1"
      node={{ nodeType: 'page', documentId: 'document-1' }}
      onDelete={onDelete}
      onEdit={onEdit}
      onDuplicate={onDuplicate}
      onHistory={onHistory}
      onReferencedBy={onReferencedBy}
      onOpenSite={onOpenSite}
    />
  ),
  play: async ({ canvasElement }) => {
    await choose(canvasElement, 'Open draft')
    await choose(canvasElement, 'Open live')
    expect(onOpenSite.mock.calls).toEqual([
      ['document-1', false],
      ['document-1', true],
    ])
    await choose(canvasElement, 'Edit…')
    await choose(canvasElement, 'Duplicate')
    await choose(canvasElement, 'History…')
    await choose(canvasElement, 'Referenced by…')
    await choose(canvasElement, 'Delete')
    for (const spy of [
      onEdit,
      onDuplicate,
      onHistory,
      onReferencedBy,
      onDelete,
    ]) {
      expect(spy).toHaveBeenCalledOnce()
      expect(spy).toHaveBeenCalledWith('node-1')
    }
  },
})

/** Folders can only be renamed or deleted. */
export const Folder = meta.story({
  render: () => (
    <TreeNodeActions
      nodeId="folder-1"
      node={{ nodeType: 'folder', documentId: null }}
      onDelete={onDelete}
      onEdit={onEdit}
      onDuplicate={onDuplicate}
      onHistory={onHistory}
      onReferencedBy={onReferencedBy}
      onOpenSite={onOpenSite}
    />
  ),
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Node actions' }),
    )
    const items = await body.findAllByRole('menuitem')
    expect(items.map((item) => item.textContent)).toEqual(['Edit…', 'Delete'])
  },
})
