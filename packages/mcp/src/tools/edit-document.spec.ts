import type { DocumentTypeRegistry } from '@rblocks/core/schema'
import type { EditingPresence } from '@rblocks/core/sync/awareness'

import { type SchemaRegistry, createPageDocument } from '@rblocks/core/cms'
import { asset } from '@rblocks/core/fields'
import { deepObserverCount } from '@rblocks/core/internal/yjs/__tests__/observers.js'
import { expect, it, vi } from 'vitest'
import * as Y from 'yjs'
import * as z from 'zod'

import type { ComponentDescriptor } from '#registry/project-schema.js'

import { stubCredential } from '#auth/__fixtures__/credential.js'
import {
  READY_IMAGE,
  READY_IMAGE_MARKER,
} from '#edit/__fixtures__/resolutions.js'
import { projectDocumentTypeRegistry } from '#registry/document-types.js'

import type { EditDocumentDeps } from './edit-document.js'

import { editInRoom } from './edit-document.js'
import { readLiveFields } from './live-document.js'

const roomFake = vi.hoisted(() => ({
  ydoc: null as unknown,
  editing: null as unknown,
}))

vi.mock('#collab/pool.js', () => ({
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
  hero: {
    type: 'hero',
    props: z.object({ title: z.string().default('') }),
    externalFields: [],
  },
  slider: {
    type: 'slider',
    props: z.object({}),
    slots: { slides: { allowedTypes: [{ type: 'hero' }] } },
    defaultSlots: {
      slides: [
        { type: 'hero', props: { title: 'Seeded 1' } },
        { type: 'hero', props: { title: 'Seeded 2' } },
      ],
    },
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
  {
    type: 'hero',
    propsSchema: {},
    slots: [],
    externalFields: [],
    references: [],
    richText: [],
  },
  {
    type: 'slider',
    propsSchema: {},
    slots: [{ name: 'slides', allowedTypes: ['hero'] }],
    externalFields: [],
    references: [],
    richText: [],
  },
]

const documentTypeRegistry: DocumentTypeRegistry = {
  page: {
    type: 'page',
    meta: z.object({ ogImageUrl: asset() }),
    externalFields: [],
  },
}

const deps: EditDocumentDeps = {
  gql: (() => Promise.reject(new Error('no network'))) as never,
  components,
  schemaRegistry: registry,
  documentTypes: projectDocumentTypeRegistry(documentTypeRegistry),
  documentTypeRegistry,
  collabUrl: 'ws://collab',
  credential: () => Promise.resolve(stubCredential('token')),
}

const target = { variantId: 'v1', documentId: 'd1' }

const resolutions = {
  symbols: new Map<number, string>(),
  assets: new Map(),
  links: new Map(),
  items: new Map(),
  lookups: new Map(),
}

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

it('fills a fresh component in one batch, without seeded content', async () => {
  const { editing, events } = fakeEditing()
  const ydoc = new Y.Doc()
  roomFake.ydoc = ydoc
  roomFake.editing = editing

  const outcome = await editInRoom(
    deps,
    target,
    [
      {
        op: 'add_component',
        parent: 'root',
        type: 'slider',
        ref: 's',
        seedDefaultSlots: false,
      },
      {
        op: 'add_component',
        parent: '@s:slides',
        type: 'hero',
        props: { title: 'Written 1' },
      },
      {
        op: 'add_component',
        parent: '@s:slides',
        type: 'hero',
        props: { title: 'Written 2' },
      },
    ],
    resolutions,
  )

  expect(outcome.problems).toEqual([])
  expect(outcome.created).toHaveLength(3)
  expect(outcome.created[0]).toMatchObject({ index: 0, ref: 's' })
  expect(outcome.created[1]?.ref).toBeUndefined()

  const doc = createPageDocument({ ydoc, registry, documentId: 'd1' })
  const slides = doc.getChildren(`${outcome.created[0]!.id}:slides`)
  expect(slides).toEqual([outcome.created[1]!.id, outcome.created[2]!.id])
  expect(
    slides.map((id) => (doc.getNodeProps(id) as { title: string }).title),
  ).toEqual(['Written 1', 'Written 2'])

  // "@s" is not a node id anyone can resolve; the extend claims the real ids.
  expect(events[0]).toEqual({ type: 'hold', targets: [] })
  expect(events[1]!.targets).toEqual(
    outcome.created.map((node) => ({ node: node.id })),
  )
})

it('stores the built asset marker for a metadata reference', async () => {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry, type: 'page' })
  roomFake.ydoc = ydoc
  roomFake.editing = fakeEditing().editing

  const outcome = await editInRoom(
    deps,
    target,
    [{ op: 'set_document_meta', patch: { ogImageUrl: READY_IMAGE.id } }],
    { ...resolutions, assets: new Map([[READY_IMAGE.id, READY_IMAGE]]) },
  )

  expect(outcome.problems).toEqual([])
  expect(readLiveFields(doc).metadata).toEqual({
    ogImageUrl: READY_IMAGE_MARKER,
  })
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

it('leaves no observers on the room document after an edit', async () => {
  const { editing } = fakeEditing()
  const ydoc = new Y.Doc()
  roomFake.ydoc = ydoc
  roomFake.editing = editing

  await editInRoom(
    deps,
    target,
    [{ op: 'add_component', parent: 'root', type: 'article' }],
    resolutions,
  )

  expect(deepObserverCount(ydoc.getMap('structure'))).toBe(0)
  expect(deepObserverCount(ydoc.getMap('values'))).toBe(0)
})
