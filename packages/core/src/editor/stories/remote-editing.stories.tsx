'use client'

import type { ReactNode } from 'react'

import { expect, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import {
  type ComponentRegistry,
  createPageDocument,
  type SchemaRegistry,
} from '#cms'
import { defineComponent, field } from '#schema'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'
import { getRenderedScale } from '#ui/canvas'

import { getElementRect, getNodeScreenPosition } from '../utils.js'
import {
  CollabEditorStory,
  createBannerDoc,
  getActiveAwareness,
} from './collab.story-fixtures.js'
import { awaitCanvasReady } from './dnd-test-utils.js'

const AGENT_USER = { name: 'Agent Smith', color: '#7c3aed', kind: 'agent' }

const quoteSchema = defineComponent({
  type: 'quote',
  displayLabel: 'Quote',
  props: field.object({
    content: field.richtext({ label: 'Content' }),
  }),
})

const quoteStyle = {
  padding: 24,
  margin: 0,
  background: '#f8fafc',
  border: '1px solid #d1d5db',
} as const

function Quote({ content }: { content: ReactNode }) {
  return <blockquote style={quoteStyle}>{content}</blockquote>
}

const quoteRegistry = { quote: quoteSchema } satisfies SchemaRegistry

const quoteComponentRegistry: ComponentRegistry<typeof quoteRegistry> = {
  quote: { schema: quoteSchema, component: Quote },
}

const meta = preview.meta({
  title: 'Editor/Remote Editing',
  parameters: { layout: 'fullscreen' },
  render: ({ doc, registry }) => (
    <CollabEditorStory doc={doc} registry={registry} />
  ),
})

const nodeDoc = createBannerDoc()

/**
 * Publishing an `editing` awareness state with a node target renders one
 * animated marker per canvas viewport over that node, labeled with the
 * participant name. Clearing the state keeps the marker visible for its
 * minimum display time before it fades out.
 */
export const NodeMarkerAppearsAndLingers = meta.story({
  args: { doc: nodeDoc },
  play: async ({ canvasElement }) => {
    const [bannerId] = nodeDoc.getChildren('root')
    const { iframe, canvasContent } = await awaitCanvasReady(
      canvasElement,
      bannerId!,
    )
    const canvas = within(canvasElement)

    getActiveAwareness().setRemoteState(99, {
      user: AGENT_USER,
      editing: { doc: 'root', targets: [{ node: bannerId }] },
    })

    await waitFor(
      () => {
        expect(canvas.getAllByTestId('remote-editing-indicator')).toHaveLength(
          2,
        )
      },
      { timeout: 3000 },
    )

    const target = getNodeScreenPosition(canvasContent, iframe, bannerId!)!
    const containing = canvas
      .getAllByTestId('remote-editing-indicator')
      .find((indicator) => {
        const rect = indicator.getBoundingClientRect()
        return (
          rect.left <= target.x &&
          target.x <= rect.right &&
          rect.top <= target.y &&
          target.y <= rect.bottom
        )
      })
    expect(containing).toBeTruthy()
    expect(containing).toHaveTextContent('Agent Smith')

    getActiveAwareness().setRemoteState(99, { user: AGENT_USER })
    expect(
      canvas.getAllByTestId('remote-editing-indicator').length,
    ).toBeGreaterThan(0)

    await waitFor(
      () => {
        expect(
          canvas.queryAllByTestId('remote-editing-indicator'),
        ).toHaveLength(0)
      },
      { timeout: 5000 },
    )
  },
})

function createFieldDoc() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: quoteRegistry })
  doc.addNode('root', 'quote', {
    content: pm.doc(pm.p('The agent is rewriting this quote right now.')),
  })
  return doc
}

const fieldDoc = createFieldDoc()

/**
 * A target carrying a richtext field path renders a field-sized marker over
 * the `data-richtext-field` element instead of the whole node.
 */
export const FieldMarkerOutlinesRichtextField = meta.story({
  args: { doc: fieldDoc, registry: quoteComponentRegistry },
  play: async ({ canvasElement }) => {
    const [quoteId] = fieldDoc.getChildren('root')
    const { iframe, canvasContent } = await awaitCanvasReady(
      canvasElement,
      quoteId!,
    )
    const canvas = within(canvasElement)

    getActiveAwareness().setRemoteState(99, {
      user: AGENT_USER,
      editing: {
        doc: 'root',
        targets: [{ node: quoteId, path: 'content' }],
      },
    })

    const fieldElement = iframe.contentDocument!.querySelector(
      '[data-richtext-field="content"]',
    )!
    const nodeElement = iframe.contentDocument!.querySelector(
      `[data-node-id="${quoteId}"]`,
    )!

    const indicator = await waitFor(
      () => {
        const scale = getRenderedScale(canvasContent)
        const expectedTop =
          iframe.getBoundingClientRect().top +
          getElementRect(fieldElement).top * scale
        const found = canvas
          .getAllByTestId('remote-editing-indicator')
          .find(
            (el) => Math.abs(el.getBoundingClientRect().top - expectedTop) < 2,
          )
        expect(found).toBeTruthy()
        return found!
      },
      { timeout: 3000 },
    )

    const scale = getRenderedScale(canvasContent)
    expect(indicator.getBoundingClientRect().height).toBeLessThan(
      nodeElement.getBoundingClientRect().height * scale,
    )
  },
})
