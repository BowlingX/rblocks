import { type SchemaRegistry } from '@rblocks/core/cms'
import { describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'
import { z } from 'zod'

import type { EditingPresence } from '../collab/editing-presence.js'
import type { ComponentDescriptor } from '../registry/project-schema.js'
import type { McpDocumentTypeRegistry } from '../registry/types.js'
import type { EditDocumentDeps } from './edit-document.js'

import { editInRoom } from './edit-document.js'

const roomFake = vi.hoisted(() => ({
  ydoc: null as unknown,
  editing: null as unknown,
}))

vi.mock('../collab/pool.js', () => ({
  withDocumentRoom: (
    _options: unknown,
    fn: (doc: unknown, editing: unknown) => unknown,
  ) => Promise.resolve(fn(roomFake.ydoc, roomFake.editing)),
}))

interface RecordedEvent {
  type: 'hold' | 'extend' | 'settle'
  targets?: unknown
}

function fakeEditing() {
  const events: RecordedEvent[] = []
  const editing: EditingPresence = {
    hold: (targets) => {
      events.push({ type: 'hold', targets })
      return {
        extend: (more) => events.push({ type: 'extend', targets: more }),
        settle: () => events.push({ type: 'settle' }),
      }
    },
    dispose: () => {},
  }
  return { editing, events }
}

const registry = {
  article: {
    type: 'article',
    props: z.object({ title: z.string().default('') }),
    externalFields: [],
  },
} as unknown as SchemaRegistry

const components: ComponentDescriptor[] = [
  {
    type: 'article',
    propsSchema: {},
    slots: [],
    externalFields: [],
    references: [],
    richText: [],
  },
]

const deps: EditDocumentDeps = {
  gql: (() => Promise.reject(new Error('no network'))) as never,
  components,
  schemaRegistry: registry,
  documentTypeRegistry: {} as McpDocumentTypeRegistry,
  collabUrl: 'ws://collab',
  token: 'token',
}

const target = { variantId: 'v1', documentId: 'd1' }

const resolutions = {
  symbols: new Map<number, string>(),
  assets: new Map(),
  links: new Map(),
}

describe('editInRoom', () => {
  it('holds targets, applies, extends created ids and settles', async () => {
    const { editing, events } = fakeEditing()
    roomFake.ydoc = new Y.Doc()
    roomFake.editing = editing

    const outcome = await editInRoom(
      deps,
      target,
      [{ op: 'add_component', parent: 'root', type: 'article' }],
      resolutions,
    )

    expect(outcome.problems).toEqual([])
    expect(outcome.created).toHaveLength(1)
    expect(events.map((event) => event.type)).toEqual([
      'hold',
      'extend',
      'settle',
    ])
    expect(events[0]).toEqual({ type: 'hold', targets: [] })
    expect(events[1]!.targets).toEqual([{ node: outcome.created[0]!.id }])
  })

  it('settles without applying when validation refuses the batch', async () => {
    const { editing, events } = fakeEditing()
    roomFake.ydoc = new Y.Doc()
    roomFake.editing = editing

    const outcome = await editInRoom(
      deps,
      target,
      [{ op: 'set_node_name', node: 'missing', name: 'X' }],
      resolutions,
    )

    expect(outcome.problems.length).toBeGreaterThan(0)
    expect(events).toEqual([
      { type: 'hold', targets: [{ node: 'missing' }] },
      { type: 'settle' },
    ])
  })
})
