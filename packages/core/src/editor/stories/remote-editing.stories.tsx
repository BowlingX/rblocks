'use client'

import type { ComponentType, ReactNode } from 'react'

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

const centeredQuoteStyle = {
  ...quoteStyle,
  height: 400,
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
} as const

function Quote({ content }: { content: ReactNode }) {
  return <blockquote style={quoteStyle}>{content}</blockquote>
}

function CenteredQuote({ content }: { content: ReactNode }) {
  return <blockquote style={centeredQuoteStyle}>{content}</blockquote>
}

const quoteRegistry = { quote: quoteSchema } satisfies SchemaRegistry

function quoteRegistryFor(
  component: ComponentType<{ content: ReactNode }>,
): ComponentRegistry<typeof quoteRegistry> {
  return { quote: { schema: quoteSchema, component } }
}

const quoteComponentRegistry = quoteRegistryFor(Quote)

const centeredQuoteComponentRegistry = quoteRegistryFor(CenteredQuote)

const meta = preview.meta({
  title: 'Editor/Remote Editing',
  parameters: { layout: 'fullscreen' },
})

const nodeDoc = createBannerDoc()

/**
 * Publishing an `editing` awareness state with a node target renders one
 * animated marker per canvas viewport over that node, labeled with the
 * participant name. Clearing the state keeps the marker visible for its
 * minimum display time before it fades out.
 */
export const NodeMarkerAppearsAndLingers = meta.story({
  render: () => <CollabEditorStory doc={nodeDoc} />,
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
  render: () => (
    <CollabEditorStory doc={fieldDoc} registry={quoteComponentRegistry} />
  ),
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
      getElementRect(nodeElement).height * scale,
    )
  },
})

function createCenteredDoc() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: quoteRegistry })
  doc.addNode('root', 'quote', { content: pm.doc(pm.p('Short.')) })
  return doc
}

const reflowDoc = createCenteredDoc()

/**
 * A field marker follows content that reflows without resizing the iframe
 * body — here a fixed-height, vertically centered container, where growing
 * text shifts everything but the body height stays constant.
 */
export const MarkerTracksContentReflow = meta.story({
  render: () => (
    <CollabEditorStory
      doc={reflowDoc}
      registry={centeredQuoteComponentRegistry}
    />
  ),
  play: async ({ canvasElement }) => {
    const [quoteId] = reflowDoc.getChildren('root')
    await awaitCanvasReady(canvasElement, quoteId!)
    const canvas = within(canvasElement)

    getActiveAwareness().setRemoteState(99, {
      user: AGENT_USER,
      editing: {
        doc: 'root',
        targets: [{ node: quoteId, path: 'content' }],
      },
    })

    const indicator = await waitFor(() => {
      const found = canvas.getAllByTestId('remote-editing-indicator')[0]
      expect(found).toBeTruthy()
      return found!
    })
    const before = indicator.getBoundingClientRect()

    const fragment = reflowDoc.getRichTextFragment(quoteId!, 'content')!
    const paragraph = fragment.get(0) as Y.XmlElement
    const text = paragraph.get(0) as Y.XmlText
    reflowDoc.ydoc.transact(() => {
      text.insert(
        text.length,
        ' Now the quote grows into several wrapped lines of copy so the vertically centered content shifts upward while the body height stays exactly the same as before.',
      )
    })

    await waitFor(() => {
      const after = indicator.getBoundingClientRect()
      expect(after.height).toBeGreaterThan(before.height)
      expect(after.top).toBeLessThan(before.top)
    })
  },
})

const nestedDoc = createFieldDoc()

/**
 * When a participant narrows a whole-node claim (e.g. from adding the node)
 * to a field claim (typing into it), the node marker would linger over the
 * field marker for its minimum display time. The nested marker is suppressed
 * while the same participant's inner marker is visible, fading out instead of
 * popping — but another participant's claim on the same node still shows.
 */
export const NestedTargetsCollapseForSameUser = meta.story({
  render: () => (
    <CollabEditorStory doc={nestedDoc} registry={quoteComponentRegistry} />
  ),
  play: async ({ canvasElement }) => {
    const [quoteId] = nestedDoc.getChildren('root')
    const { iframe, canvasContent } = await awaitCanvasReady(
      canvasElement,
      quoteId!,
    )
    const canvas = within(canvasElement)
    const nodeElement = iframe.contentDocument!.querySelector(
      `[data-node-id="${quoteId}"]`,
    )!

    getActiveAwareness().setRemoteState(99, {
      user: AGENT_USER,
      editing: { doc: 'root', targets: [{ node: quoteId }] },
    })
    await waitFor(() => {
      expect(canvas.getAllByTestId('remote-editing-indicator')).toHaveLength(2)
    })

    getActiveAwareness().setRemoteState(99, {
      user: AGENT_USER,
      editing: {
        doc: 'root',
        targets: [{ node: quoteId, path: 'content' }],
      },
    })

    await waitFor(() => {
      expect(canvas.getAllByTestId('remote-editing-indicator')).toHaveLength(4)
    })

    await waitFor(() => {
      const indicators = canvas.getAllByTestId('remote-editing-indicator')
      expect(indicators).toHaveLength(2)
      const scale = getRenderedScale(canvasContent)
      for (const marker of indicators) {
        expect(marker.getBoundingClientRect().width).toBeLessThan(
          getElementRect(nodeElement).width * scale,
        )
      }
    })

    getActiveAwareness().setRemoteState(98, {
      user: { name: 'Mara', color: '#0369a1' },
      editing: { doc: 'root', targets: [{ node: quoteId }] },
    })

    await waitFor(() => {
      expect(canvas.getAllByTestId('remote-editing-indicator')).toHaveLength(4)
    })
  },
})
