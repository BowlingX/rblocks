import type { LookupTransport } from '@rblocks/core/cms/lookups'

import { createPageDocument } from '@rblocks/core/cms'
import { lookupValueKey } from '@rblocks/core/cms/lookups'
import {
  defineComponent,
  defineDocument,
  defineLookup,
  field,
  type LookupOption,
} from '@rblocks/core/schema'
import { describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'
import * as z from 'zod'

import { projectDocumentTypeRegistry } from '#registry/document-types.js'
import { projectSchemaRegistry } from '#registry/project-schema.js'

import type { RuntimeCheckContext } from './check-context.js'
import type { LookupResolutions } from './lookup-values.js'
import type { EditOp } from './ops.js'

import { fetchLookupResolutions } from './lookup-values.js'
import { runtimeOpProblems } from './runtime-checks.js'

const hotels = defineLookup({ name: 'hotels', value: z.string() })
const rooms = defineLookup({ name: 'rooms', value: z.number(), mode: 'tree' })

const registry = {
  offer: defineComponent({
    type: 'offer',
    props: field.object({
      hotel: field.lookup(hotels).optional(),
      hotels: field.lookup(hotels, { multiple: true }).optional(),
      target: field
        .discriminatedUnion('kind', [
          field.object({
            kind: z.literal('hotel'),
            item: field.lookup(hotels),
          }),
          field.object({ kind: z.literal('room'), item: field.lookup(rooms) }),
        ])
        .optional(),
      either: field
        .union([field.lookup(hotels), field.lookup(rooms)])
        .optional(),
    }),
  }),
  plain: defineComponent({
    type: 'plain',
    props: field.object({ title: field.string().optional() }),
  }),
}

const documentTypeRegistry = {
  page: defineDocument({
    type: 'page',
    meta: field.object({ hotel: field.lookup(hotels).optional() }),
  }),
}

function options(...list: LookupOption[]) {
  return new Map(list.map((option) => [lookupValueKey(option.value), option]))
}

const lookups: LookupResolutions = new Map([
  ['hotels', options({ value: 'caldera', label: 'Caldera Suites' })],
  [
    'rooms',
    options(
      { value: 2, label: 'Suites', selectable: false },
      { value: 21, label: 'Caldera suite', parent: 2 },
    ),
  ],
])

const ctx: RuntimeCheckContext = {
  components: projectSchemaRegistry(registry),
  schemaRegistry: registry,
  documentTypes: projectDocumentTypeRegistry(documentTypeRegistry),
  documentTypeRegistry,
  symbols: new Map(),
  assets: new Map(),
  links: new Map(),
  lookups,
}

function problemsOf(...ops: EditOp[]) {
  const doc = createPageDocument({
    ydoc: new Y.Doc(),
    registry,
    type: 'page',
    documentTypeRegistry,
  })
  const offer = doc.addNode('root', 'offer')
  for (const op of ops) if (op.op === 'set_props') op.node = offer
  return runtimeOpProblems(doc, ops, ctx).map((problem) => problem.message)
}

const setProps = (patch: Record<string, unknown>): EditOp => ({
  op: 'set_props',
  node: '',
  patch,
})

describe('lookup descriptors', () => {
  it('lists lookups with their mode and union scope, and omits them when there are none', () => {
    const [offer, plain] = ctx.components
    expect(offer?.lookups).toContainEqual({
      path: 'target.item',
      lookup: 'rooms',
      mode: 'tree',
      multiple: false,
      scope: {
        discriminatorPath: ['target', 'kind'],
        discriminatorValue: 'room',
      },
    })
    expect(plain).not.toHaveProperty('lookups')
    expect(ctx.documentTypes[0]?.lookups).toEqual([
      { path: 'hotel', lookup: 'hotels', mode: 'search', multiple: false },
    ])
  })
})

describe('lookup values in edits', () => {
  it('accepts values the lookups know', () => {
    expect(
      problemsOf(
        setProps({
          hotel: 'caldera',
          hotels: ['caldera'],
          target: { kind: 'room', item: 21 },
          either: 21,
        }),
        { op: 'set_document_meta', patch: { hotel: 'caldera' } },
      ),
    ).toEqual([])
  })

  it('refuses unknown values and grouping options', () => {
    expect(problemsOf(setProps({ hotels: ['caldera', 'atlantis'] }))).toEqual([
      expect.stringMatching(
        /^"hotels": "atlantis" is not a known "hotels" value; search_lookup/u,
      ),
    ])
    expect(problemsOf(setProps({ target: { kind: 'room', item: 2 } }))).toEqual(
      [
        expect.stringMatching(
          /^"target.item": 2 only groups other "rooms" options/u,
        ),
      ],
    )
    expect(
      problemsOf({ op: 'set_document_meta', patch: { hotel: 'atlantis' } }),
    ).toEqual([expect.stringContaining('"hotel": "atlantis" is not a known')])
  })

  it('checks the selected branch only, and any lookup of a union at one path', () => {
    expect(
      problemsOf(setProps({ target: { kind: 'hotel', item: 21 } })),
    ).toContainEqual(
      expect.stringContaining(
        '"target.item": 21 is not a known "hotels" value',
      ),
    )
    expect(problemsOf(setProps({ either: 'caldera' }))).toEqual([])
    expect(problemsOf(setProps({ either: 'atlantis' }))).toEqual([
      expect.stringContaining('is not a known "hotels" or "rooms" value'),
    ])
  })
})

describe('fetchLookupResolutions', () => {
  const ops: EditOp[] = [
    { op: 'add_component', parent: 'root', type: 'plain' },
    {
      op: 'add_component',
      parent: 'root',
      type: 'offer',
      props: { hotel: 'caldera', hotels: ['caldera', 'blue'] },
    },
    { op: 'set_document_meta', patch: { hotel: 'palazzo' } },
  ]

  it('resolves each lookup once with the distinct written values', async () => {
    const transport = vi.fn<LookupTransport>(async (request) => ({
      options:
        request.op === 'resolve'
          ? [{ value: request.values[0], label: 'First' }]
          : [],
      complete: false,
    }))
    const { resolutions, problems } = await fetchLookupResolutions(
      transport,
      ops,
      ctx.components,
      ctx.documentTypes,
    )
    expect(problems).toEqual([])
    expect(transport).toHaveBeenCalledTimes(1)
    expect(transport.mock.calls[0]?.[0]).toEqual({
      op: 'resolve',
      lookup: 'hotels',
      values: ['caldera', 'blue', 'palazzo'],
    })
    expect([...resolutions.get('hotels')!.keys()]).toEqual([
      lookupValueKey('caldera'),
    ])
  })

  it('refuses on the first op that wrote a lookup it cannot check', async () => {
    const failing = vi.fn<LookupTransport>(() =>
      Promise.reject(new Error('catalog down')),
    )
    const outcomes = await Promise.all(
      [failing, undefined].map((transport) =>
        fetchLookupResolutions(
          transport,
          ops,
          ctx.components,
          ctx.documentTypes,
        ),
      ),
    )
    for (const { problems } of outcomes) {
      expect(problems).toEqual([
        {
          index: 1,
          op: 'add_component',
          message: expect.stringContaining('lookup "hotels" could not check'),
        },
      ])
    }
  })
})
