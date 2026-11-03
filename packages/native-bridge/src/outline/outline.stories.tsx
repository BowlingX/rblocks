import { expect, waitFor } from 'storybook/test'

import preview from '#.storybook/preview'
import {
  canvasStories,
  outlineLabels,
  withNativeBackdrop,
} from '#__fixtures__/canvas-story.jsx'
import { createDemoDocument } from '#__fixtures__/demo-document.js'

const meta = preview.meta({
  title: 'Surfaces/Outline',
  parameters: { layout: 'fullscreen' },
  decorators: [withNativeBackdrop],
})

const { current, fresh, render, renderLocalized } =
  canvasStories(createDemoDocument)

const DEMO_LABELS = [
  'Banner',
  'Section',
  'Slot: "content"',
  'First card',
  'Second card',
]

/** Streams the node tree with localized labels, sends each icon once and follows renames from native and from other clients. */
export const Snapshot = meta.story({
  beforeEach: fresh(),
  render,
  play: async () => {
    const { peer, doc, ids } = current()
    await waitFor(() => expect(outlineLabels(peer)).toEqual(DEMO_LABELS))
    const snapshot = peer.last('outline.snapshot')!
    expect(snapshot.rows.map((row) => row.icon)).toEqual([
      'component:banner',
      'component',
      'slot',
      'component',
      'component',
    ])
    await waitFor(() =>
      expect(
        peer.all('outline.icons').flatMap(({ icons }) => Object.keys(icons)),
      ).toEqual(
        expect.arrayContaining(['component', 'component:banner', 'slot']),
      ),
    )
    expect(
      peer.all('outline.icons').flatMap(({ icons }) => Object.keys(icons)),
    ).toHaveLength(3)
    await peer.client.request('outline.rename', {
      nodeId: ids.banner,
      name: 'Hero',
    })
    await waitFor(() => expect(outlineLabels(peer)?.[0]).toBe('Hero'))
    doc.setNodeName(ids.second, 'Renamed elsewhere')
    await waitFor(() =>
      expect(outlineLabels(peer)?.[4]).toBe('Renamed elsewhere'),
    )
    await expect(
      peer.client.request('outline.rename', { nodeId: ids.slot, name: 'x' }),
    ).rejects.toMatchObject({ code: 'not_found' })
  },
})

/** Labels the rows in the language native configures and sends them again when native switches it. */
export const Language = meta.story({
  beforeEach: fresh({ locale: 'de-DE', timeZone: 'Europe/Berlin' }),
  render: renderLocalized,
  play: async () => {
    const { peer } = current()
    await waitFor(() =>
      expect(outlineLabels(peer)?.[2]).toBe('Slot: „content“'),
    )
    await peer.client.request('configure', {
      ...peer.configuration,
      locale: 'en',
    })
    await waitFor(() => expect(outlineLabels(peer)).toEqual(DEMO_LABELS))
  },
})

/** Answers a drag with every target that takes the dragged nodes and moves them there as one undo step. */
export const Drag = meta.story({
  beforeEach: fresh(),
  render,
  play: async () => {
    const { peer, doc, ids } = current()
    const { targets } = await peer.client.request('outline.dropTargets', {
      nodeIds: [ids.first],
    })
    expect(targets).toContainEqual({ targetId: ids.second, position: 'after' })
    expect(targets).toContainEqual({ targetId: ids.slot, position: 'inside' })
    expect(targets).not.toContainEqual({
      targetId: ids.second,
      position: 'inside',
    })
    await peer.client.request('outline.move', {
      nodeIds: [ids.first],
      target: { targetId: ids.second, position: 'after' },
    })
    await waitFor(() =>
      expect(outlineLabels(peer)?.slice(3)).toEqual([
        'Second card',
        'First card',
      ]),
    )
    await expect(
      peer.client.request('outline.move', {
        nodeIds: [ids.banner],
        target: { targetId: ids.first, position: 'inside' },
      }),
    ).rejects.toMatchObject({ code: 'rejected' })
    expect(await peer.client.request('history.undo', {})).toEqual({ ran: true })
    expect(doc.getChildren(ids.slot)).toEqual([ids.first, ids.second])
  },
})

/** Runs native's node commands and undo history as single undo steps and reports what can be undone. */
export const Commands = meta.story({
  beforeEach: fresh(),
  render,
  play: async () => {
    const { peer, doc, ids } = current()
    await waitFor(() =>
      expect(peer.last('document.status')?.history).toEqual({
        canUndo: false,
        canRedo: false,
      }),
    )
    const { nodeId: copy } = await peer.client.request('node.duplicate', {
      nodeId: ids.first,
    })
    expect(doc.getChildren(ids.slot)).toEqual([ids.first, copy, ids.second])
    await waitFor(() =>
      expect(peer.last('selection.changed')).toEqual({ nodeIds: [copy] }),
    )
    await waitFor(() =>
      expect(peer.last('document.status')?.history.canUndo).toBe(true),
    )
    expect(await peer.client.request('node.remove', { nodeId: copy })).toEqual({
      nextNodeId: ids.second,
    })
    await waitFor(() =>
      expect(peer.last('selection.changed')).toEqual({ nodeIds: [ids.second] }),
    )
    expect(
      await peer.client.request('node.moveBy', {
        nodeId: ids.second,
        offset: -1,
      }),
    ).toEqual({ ran: true })
    await peer.client.request('node.move', {
      nodeId: ids.second,
      target: { nodeId: ids.section, position: 'inside', slotName: 'content' },
    })
    expect(doc.getChildren(ids.slot)).toEqual([ids.first, ids.second])
    await expect(
      peer.client.request('node.move', {
        nodeId: ids.section,
        target: { nodeId: ids.first, position: 'after' },
      }),
    ).rejects.toMatchObject({ code: 'rejected' })
    await expect(
      peer.client.request('node.remove', { nodeId: 'nope' }),
    ).rejects.toMatchObject({ code: 'not_found' })
    expect(await peer.client.request('history.undo', {})).toEqual({ ran: true })
    expect(doc.getChildren(ids.slot)).toEqual([ids.second, ids.first])
    expect(await peer.client.request('history.redo', {})).toEqual({ ran: true })
    await waitFor(() =>
      expect(peer.last('document.status')?.history.canRedo).toBe(false),
    )
  },
})

/** Refuses every edit while native has turned editing off, but still answers drag targets. */
export const ReadOnly = meta.story({
  beforeEach: fresh({ readOnly: true }),
  render,
  play: async () => {
    const { peer, ids } = current()
    await Promise.all(
      [
        peer.client.request('node.remove', { nodeId: ids.first }),
        peer.client.request('outline.rename', { nodeId: ids.first, name: 'x' }),
        peer.client.request('history.undo', {}),
      ].map((request) =>
        expect(request).rejects.toMatchObject({ code: 'read_only' }),
      ),
    )
    const { targets } = await peer.client.request('outline.dropTargets', {
      nodeIds: [ids.first],
    })
    expect(targets.length).toBeGreaterThan(0)
    expect(current().doc.getChildren(ids.slot)).toHaveLength(2)
  },
})
