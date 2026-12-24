import { mountedEditor } from '@rblocks/core/internal/cms/__tests__/rich-block-document.js'
import { defineCollection, field } from '@rblocks/core/schema'
import { expect, waitFor } from 'storybook/test'
import * as z from 'zod'

import type { JsonObject, RichtextField } from '#protocol'

import preview from '#.storybook/preview'
import { NativeLanguage } from '#__fixtures__/canvas-story.jsx'
import { createNativePeer, type NativePeer } from '#__fixtures__/native-peer.js'
import {
  activatedWithBlocks,
  editorFocused,
  focusedAtEnd,
  readOnlyEnds,
} from '#__fixtures__/richtext-story.js'
import { BridgeSession } from '#bridge'

import { RichtextValueSurface } from './richtext-value-surface.js'

const meta = preview.meta({
  title: 'Surfaces/RichtextValueSurface',
  parameters: { layout: 'fullscreen' },
})

const posts = defineCollection({
  name: 'posts',
  label: 'Posts',
  titleField: 'title',
  fields: z.object({
    title: field.string({ label: 'Title' }),
    body: field.richtext({ label: 'Body', assets: {} }),
  }),
})

const ITEM = '7d1e2f3a-4b5c-4d6e-8f9a-0b1c2d3e4f5a'
const PHOTO = '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d'
const BODY = {
  schema: { kind: 'collection', collection: 'posts' },
  itemId: ITEM,
  fieldPath: 'body',
} as const
const BODY_FIELD: RichtextField = { kind: 'value', ...BODY }

function text(line: string) {
  return {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: line }] }],
  }
}

/** A line as the editor writes it, with its block's attributes. */
function written(line: string) {
  return {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        attrs: { textAlign: null },
        content: [{ type: 'text', text: line }],
      },
    ],
  }
}

let peer: NativePeer | null = null

const current = () => {
  if (!peer) throw new Error('The value stories need a peer in beforeEach')
  return peer
}

const fresh = () => {
  peer = createNativePeer({ input: 'touch' })
}

function ValueStory() {
  return (
    <BridgeSession transport={current().transport} surface="richtextValue">
      <NativeLanguage>
        <RichtextValueSurface collections={{ posts }} />
      </NativeLanguage>
    </BridgeSession>
  )
}

async function load(
  seq: number,
  value: JsonObject | null,
  { readOnly = false, fieldPath = 'body' } = {},
) {
  await waitFor(() => expect(current().last('hello')).toBeDefined())
  return current().client.request('richtext.load', {
    seq,
    field: { ...BODY, fieldPath },
    value,
    readOnly,
  })
}

function changes() {
  return current().all('richtext.valueChanged')
}

/** Says hello as the value page and shows nothing until native loads a value, which it then edits with the caret at its end; edits go to native at once, then at most every 250 ms, and a flush sends the pending one. Unloading the value ends editing. */
export const Loaded = meta.story({
  beforeEach: fresh,
  render: () => <ValueStory />,
  play: async ({ canvasElement }) => {
    expect(await load(1, text('Hello'))).toEqual({})
    const peer = current()
    expect(peer.last('hello')).toMatchObject({ surface: 'richtextValue' })
    expect(peer.last('hello')?.capabilities).not.toContain('navigation')
    expect(canvasElement).toHaveTextContent('Hello')
    await activatedWithBlocks(peer, BODY_FIELD, {
      assets: { blocks: ['image', 'video'] },
    })
    await focusedAtEnd(canvasElement)
    const editor = mountedEditor(canvasElement)
    expect(changes()).toEqual([])

    editor.commands.insertContent(' world')
    await waitFor(() =>
      expect(changes()).toEqual([{ seq: 1, value: written('Hello world') }]),
    )
    editor.commands.insertContent('!')
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(changes()).toHaveLength(1)
    expect(await peer.client.request('richtext.flush', {})).toEqual({})
    expect(changes()).toEqual([
      { seq: 1, value: written('Hello world') },
      { seq: 1, value: written('Hello world!') },
    ])

    expect(await peer.client.request('richtext.unload', { seq: 1 })).toEqual({})
    await waitFor(() =>
      expect(peer.last('richtext.deactivated')).toEqual({ field: BODY_FIELD }),
    )
    expect(canvasElement.querySelector('.ProseMirror')).toBeNull()
  },
})

/** A later load sends the pending edit of the value it replaces first, with that value's seq; unloading the replaced one then does nothing. */
export const Replaced = meta.story({
  beforeEach: fresh,
  render: () => <ValueStory />,
  play: async ({ canvasElement }) => {
    await load(1, text('One'))
    const peer = current()
    await waitFor(() => expect(editorFocused(canvasElement)).toBe(true))
    mountedEditor(canvasElement).commands.insertContent('a')
    mountedEditor(canvasElement).commands.insertContent('b')
    await waitFor(() => expect(changes()).toHaveLength(1))

    await load(2, null)
    expect(changes()).toEqual([
      { seq: 1, value: written('Onea') },
      { seq: 1, value: written('Oneab') },
    ])
    await waitFor(() => expect(peer.all('richtext.activated')).toHaveLength(2))
    expect(peer.all('richtext.deactivated')).toHaveLength(1)
    expect(canvasElement).not.toHaveTextContent('One')

    await peer.client.request('richtext.unload', { seq: 1 })
    await waitFor(() => expect(editorFocused(canvasElement)).toBe(true))
    mountedEditor(canvasElement).commands.insertContent('Two')
    await waitFor(() =>
      expect(changes().at(-1)).toEqual({ seq: 2, value: written('Two') }),
    )
    expect(peer.all('richtext.deactivated')).toHaveLength(1)
  },
})

/** Native's commands edit the value with its own undo history, and an asset block and a link the editor wrote load back unchanged. */
export const Commands = meta.story({
  beforeEach: fresh,
  render: () => <ValueStory />,
  play: async ({ canvasElement }) => {
    await load(1, text('Hello'))
    const peer = current()
    const editor = mountedEditor(canvasElement)
    await waitFor(() => expect(editorFocused(canvasElement)).toBe(true))
    expect(
      await peer.client.request('richtext.command', {
        command: { type: 'undo' },
      }),
    ).toEqual({ ran: false })

    editor.commands.setTextSelection({ from: 1, to: 6 })
    expect(
      await peer.client.request('richtext.command', {
        command: {
          type: 'link',
          value: { kind: 'external', href: 'https://example.com' },
        },
      }),
    ).toEqual({ ran: true })
    expect(
      await peer.client.request('richtext.insertAsset', {
        asset: { $asset: true, id: PHOTO, kind: 'image' },
      }),
    ).toEqual({ ran: true })
    await peer.client.request('richtext.flush', {})
    const written = changes().at(-1)!.value
    expect(JSON.stringify(written)).toContain(PHOTO)
    expect(JSON.stringify(written)).toContain('https://example.com')

    await waitFor(() =>
      expect(peer.last('richtext.state')?.state.history.canUndo).toBe(true),
    )
    expect(
      await peer.client.request('richtext.command', {
        command: { type: 'undo' },
      }),
    ).toEqual({ ran: true })
    await peer.client.request('richtext.flush', {})
    expect(JSON.stringify(changes().at(-1)!.value)).not.toContain(PHOTO)

    await load(2, written)
    expect(mountedEditor(canvasElement).getJSON()).toEqual(written)
    expect(
      await peer.client.request('richtext.command', {
        command: { type: 'undo' },
      }),
    ).toEqual({ ran: false })
  },
})

/** A read-only value shows without tools and refuses commands; a page native turned read-only ends editing and refuses commands too. */
export const ReadOnly = meta.story({
  beforeEach: fresh,
  render: () => <ValueStory />,
  play: async ({ canvasElement }) => {
    await load(1, text('Kept'), { readOnly: true })
    const peer = current()
    expect(canvasElement).toHaveTextContent('Kept')
    expect(mountedEditor(canvasElement).isEditable).toBe(false)
    expect(peer.all('richtext.activated')).toEqual([])
    expect(
      await peer.client.request('richtext.command', {
        command: { type: 'mark', mark: 'bold' },
      }),
    ).toEqual({ ran: false })

    await load(2, text('Open'))
    await waitFor(() => expect(peer.all('richtext.activated')).toHaveLength(1))
    await readOnlyEnds(peer, BODY_FIELD)
    expect(mountedEditor(canvasElement).isEditable).toBe(false)
    await expect(
      peer.client.request('richtext.command', {
        command: { type: 'mark', mark: 'bold' },
      }),
    ).rejects.toMatchObject({ code: 'read_only' })
  },
})

/** Refuses a load of a field that is not a richtext field of the collection, keeping what it shows. */
export const UnknownField = meta.story({
  beforeEach: fresh,
  render: () => <ValueStory />,
  play: async ({ canvasElement }) => {
    await load(1, text('Shown'))
    await expect(
      load(2, text('Title'), { fieldPath: 'title' }),
    ).rejects.toMatchObject({ code: 'not_found' })
    expect(canvasElement).toHaveTextContent('Shown')
  },
})
