'use client'

import { type CSSProperties, type ReactNode } from 'react'

import { expect } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import {
  type ComponentRegistry,
  createPageDocument,
  type SchemaRegistry,
} from '#cms'
import { onRightToLeftSite } from '#frame/__fixtures__/right-to-left-site.js'
import { defineComponent, field } from '#schema'
import { dispatchDragEvent } from '#ui/__fixtures__/drag-events.js'
import { DRAG_TYPE_CREATE } from '#ui/dnd-constants'

import { getActiveEditorStore } from '../editor-store-context.js'
import { getIframeElementScreenRect, getSiblingDirection } from '../utils.js'
import { CollabEditorStory } from './collab.story-fixtures.js'
import { awaitCanvasReady, expectDropTarget } from './dnd-test-utils.js'
import { cardSchema, storyComponentRegistry } from './dnd.story-fixtures.js'

const gridSchema = defineComponent({
  type: 'grid',
  displayLabel: 'Grid',
  props: field.object({
    title: field.string({ label: 'Title' }),
  }),
  defaultValues: () => ({ title: 'Grid' }),
  slots: {
    items: { label: 'Items', allowedTypes: [cardSchema] },
  },
})

const registry = { card: cardSchema, grid: gridSchema } satisfies SchemaRegistry

const gridCss =
  '[data-grid-story] [data-slot] { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }'

const sectionStyle: CSSProperties = { padding: 40 }

function Grid({
  title,
  slots,
}: {
  title: string
  slots: { items: ReactNode }
}) {
  return (
    <section data-grid-story="" style={sectionStyle}>
      <style>{gridCss}</style>
      <h2>{title}</h2>
      {slots.items}
    </section>
  )
}

const componentRegistry: ComponentRegistry<typeof registry> = {
  card: storyComponentRegistry.card,
  grid: { schema: gridSchema, component: Grid },
}

function createGridDoc() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry })
  const gridId = doc.addNode('root', 'grid', { title: 'Grid' })
  for (let index = 0; index < 4; index++) {
    doc.addNode(`${gridId}:items`, 'card', { label: `Card ${index + 1}` })
  }
  return doc
}

const doc = createGridDoc()

const meta = preview.meta({
  title: 'Editor/Drag And Drop Grid',
  parameters: { layout: 'fullscreen' },
})

/**
 * Cards laid out side by side in a CSS grid resolve to a horizontal drop
 * direction (left/right indicator); the same grid collapsed to a single
 * column resolves to vertical (top/bottom indicator). Sibling geometry is
 * measured inside the canvas iframe, whose elements belong to a different
 * realm than the editor code.
 */
export const GridDropDirection = meta.story({
  render: () => <CollabEditorStory doc={doc} registry={componentRegistry} />,
  play: async ({ canvasElement }) => {
    const gridId = doc.getChildren('root')[0]!
    const cardIds = doc.getChildren(`${gridId}:items`)
    const { iframe } = await awaitCanvasReady(canvasElement, cardIds[1]!)

    const wrapper = iframe.contentDocument!.querySelector<HTMLElement>(
      `[data-node-id="${cardIds[1]}"]`,
    )!
    expect(getSiblingDirection(wrapper)).toBe('horizontal')

    const slot = wrapper.parentElement!
    slot.style.gridTemplateColumns = '1fr'
    expect(getSiblingDirection(wrapper)).toBe('vertical')
    slot.style.gridTemplateColumns = ''
  },
})

async function dragCardOver(
  iframe: HTMLIFrameElement,
  nodeId: string,
  side: 'left' | 'right',
) {
  const store = getActiveEditorStore().getState()
  const { rect } = getIframeElementScreenRect(
    store,
    iframe,
    `[data-node-id="${nodeId}"]`,
  )!
  const data = new DataTransfer()
  data.setData(DRAG_TYPE_CREATE, 'card')
  store.setDraggedComponentType('card')
  const point = {
    x: rect.left + rect.width * (side === 'left' ? 0.1 : 0.9),
    y: rect.top + rect.height / 2,
  }
  await dispatchDragEvent(iframe, 'dragEnter', data, point)
  await dispatchDragEvent(iframe, 'dragOver', data, point)
}

/**
 * The frames take the direction of the site, whatever language the editor
 * is in, so the first card stands on the right. A drop on the right half of a
 * card lands before it, where the line shows.
 */
export const RightToLeftSite = meta.story({
  beforeEach: onRightToLeftSite(),
  render: () => <CollabEditorStory doc={doc} registry={componentRegistry} />,
  play: async ({ canvasElement }) => {
    const gridId = doc.getChildren('root')[0]!
    const cardId = doc.getChildren(`${gridId}:items`)[1]!
    const { iframe } = await awaitCanvasReady(canvasElement, cardId)
    expect(document.documentElement.dir).toBe('ltr')
    expect(iframe.contentDocument!.documentElement.dir).toBe('rtl')

    try {
      await dragCardOver(iframe, cardId, 'left')
      await expectDropTarget({
        nodeId: cardId,
        position: 'after',
        direction: 'horizontalReverse',
      })()
      await dragCardOver(iframe, cardId, 'right')
      await expectDropTarget({ nodeId: cardId, position: 'before' })()
    } finally {
      getActiveEditorStore().getState().setDraggedComponentType(null)
    }
  },
})
