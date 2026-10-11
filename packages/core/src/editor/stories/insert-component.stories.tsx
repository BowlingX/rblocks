'use client'

import { expect, userEvent, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import { createPageDocument } from '#cms'
import { Editor } from '#editor'

import { getActiveEditorStore } from '../editor-store-context.js'
import { getNodeScreenPosition } from '../utils.js'
import { awaitCanvasReady, selectNodeOnCanvas } from './dnd-test-utils.js'
import { storyComponentRegistry, storyRegistry } from './dnd.story-fixtures.js'

function sectionSlot(doc: ReturnType<typeof createSectionDoc>) {
  const [, sectionId] = doc.getChildren('root')
  return { sectionId: sectionId!, slotId: `${sectionId}:content` }
}

function createSectionDoc() {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry: storyRegistry })
  doc.addNode('root', 'banner', { text: 'Banner' })
  const sectionId = doc.addNode('root', 'section', { title: 'Section' })
  doc.addNode(`${sectionId}:content`, 'card', { label: 'Card' })
  return doc
}

function findAddComponentButton(
  canvasElement: HTMLElement,
  where: (button: HTMLElement) => boolean,
) {
  return waitFor(() => {
    const button = within(canvasElement)
      .getAllByRole('button', { name: 'Add component' })
      .find(where)
    expect(button).toBeTruthy()
    return button!
  })
}

const isTrigger = (button: HTMLElement) => button.hasAttribute('aria-haspopup')
const inCanvasOverlay = (button: HTMLElement) =>
  button.closest('[data-canvas-overlay]') != null
const inOutline = (button: HTMLElement) =>
  !isTrigger(button) && !inCanvasOverlay(button)

async function openChooserWith(canvasElement: HTMLElement, button: Element) {
  await userEvent.click(button)
  return findChooser(canvasElement)
}

async function findChooser(canvasElement: HTMLElement) {
  return within(
    await within(canvasElement.ownerDocument.body).findByRole('dialog', {
      name: 'Add component',
    }),
  )
}

async function openSidebarChooser(canvasElement: HTMLElement) {
  const trigger = await findAddComponentButton(canvasElement, isTrigger)
  return openChooserWith(canvasElement, trigger)
}

async function expectSelected(nodeId: string) {
  await waitFor(() =>
    expect(getActiveEditorStore().getState().selectedNodeId).toBe(nodeId),
  )
}

function cardInSection(doc: ReturnType<typeof createSectionDoc>) {
  const { slotId } = sectionSlot(doc)
  const [cardId] = doc.getChildren(slotId)
  return { slotId, cardId: cardId! }
}

async function chooseBannerAfterCard(
  chooser: Awaited<ReturnType<typeof findChooser>>,
  doc: ReturnType<typeof createSectionDoc>,
) {
  const { slotId, cardId } = cardInSection(doc)
  await userEvent.click(await chooser.findByRole('option', { name: 'Banner' }))
  await expect(chooser.queryByRole('option', { name: 'Container' })).toBeNull()
  await waitFor(() => expect(doc.getChildren(slotId)).toHaveLength(2))
  await expect(doc.getChildren(slotId)[0]).toBe(cardId)
}

const meta = preview.meta({
  title: 'Editor/Insert Component',
  parameters: { layout: 'fullscreen' },
  render: ({ doc }) => <Editor registry={storyComponentRegistry} doc={doc} />,
})

/** A click inserts into the selected section's slot and selects the new node. */
export const ClickInsertsInsideSelection = meta.story({
  args: { doc: createSectionDoc() },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    const { sectionId, slotId } = sectionSlot(doc)
    await awaitCanvasReady(canvasElement, sectionId)
    await userEvent.click(
      await within(canvasElement).findByRole('treeitem', { name: /Section/u }),
    )
    await expectSelected(sectionId)

    const chooser = await openSidebarChooser(canvasElement)
    await userEvent.click(await chooser.findByRole('option', { name: 'Card' }))

    await waitFor(() => expect(doc.getChildren(slotId)).toHaveLength(2))
    await expectSelected(doc.getChildren(slotId)[1]!)
  },
})

/** The A key opens the popover; a leaf takes no children, so a click inserts after it and types its slot rejects are muted. */
export const ClickInsertsAfterLeaf = meta.story({
  args: { doc: createSectionDoc() },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    const { slotId, cardId } = cardInSection(doc)
    await selectNodeOnCanvas(canvasElement, cardId)

    await userEvent.keyboard('a')
    const chooser = await findChooser(canvasElement)
    const container = await chooser.findByRole('option', { name: 'Container' })
    expect(container).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(container)
    expect(doc.getChildren(slotId)).toEqual([cardId])

    await userEvent.click(chooser.getByRole('option', { name: 'Banner' }))
    await waitFor(() => expect(doc.getChildren(slotId)).toHaveLength(2))
    const [, insertedId] = doc.getChildren(slotId)
    expect(doc.getNodeType(insertedId!)).toBe('banner')
    await expectSelected(insertedId!)
  },
})

/** Right-click ▸ Insert ▸ After… opens the popover with only the components that fit after the node. */
export const ContextMenuInsertAfter = meta.story({
  args: { doc: createSectionDoc() },
  play: async ({ canvasElement, args, userEvent }) => {
    const { doc } = args
    const { cardId } = cardInSection(doc)
    const { iframe, canvasContent } = await awaitCanvasReady(
      canvasElement,
      cardId,
    )
    const trigger = within(canvasElement).getByTestId('canvas-context-menu')
    const point = getNodeScreenPosition(canvasContent, iframe, cardId)!
    await userEvent.pointer([
      { target: trigger, coords: point },
      { target: trigger, coords: point, keys: '[MouseRight>]' },
    ])

    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('menuitem', { name: 'Insert' }))
    await userEvent.click(await body.findByRole('menuitem', { name: 'After…' }))
    await chooseBannerAfterCard(await findChooser(canvasElement), doc)
  },
})

/** The selection toolbar's + opens the popover for the position after the selected node. */
export const ToolbarAddAfter = meta.story({
  args: { doc: createSectionDoc() },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    await selectNodeOnCanvas(canvasElement, cardInSection(doc).cardId)

    const addAfter = await within(canvasElement).findByRole('button', {
      name: 'Add component after',
    })
    await chooseBannerAfterCard(
      await openChooserWith(canvasElement, addAfter),
      doc,
    )
  },
})

/** Escape in the search clears the query first and closes the popover once it is empty. */
export const EscapeClearsThenCloses = meta.story({
  args: { doc: createSectionDoc() },
  play: async ({ canvasElement }) => {
    await awaitCanvasReady(canvasElement)
    const chooser = await openSidebarChooser(canvasElement)
    const search = chooser.getByRole('combobox')
    await waitFor(() => expect(search).toHaveFocus())

    await userEvent.keyboard('ban')
    await userEvent.keyboard('{Escape}')
    await expect(search).toHaveValue('')
    await expect(search).toBeInTheDocument()

    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(search).not.toBeInTheDocument())
  },
})

function createEmptyDoc() {
  return createPageDocument({ ydoc: new Y.Doc(), registry: storyRegistry })
}

/** An empty document offers the add-component popover from the desktop frame's bar and the outline. */
export const EmptyDocument = meta.story({
  args: { doc: createEmptyDoc() },
})

/** A click in the popover opened from the frame's bar adds to the root. */
export const EmptyDocumentShortcuts = meta.story({
  args: { doc: createEmptyDoc() },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    await awaitCanvasReady(canvasElement)
    await findAddComponentButton(canvasElement, inOutline)
    const barButton = await findAddComponentButton(
      canvasElement,
      inCanvasOverlay,
    )

    const chooser = await openChooserWith(canvasElement, barButton)
    await userEvent.click(
      await chooser.findByRole('option', { name: 'Banner' }),
    )

    await waitFor(() => expect(doc.getChildren('root')).toHaveLength(1))
    await waitFor(() => expect(barButton.isConnected).toBe(false))
  },
})
