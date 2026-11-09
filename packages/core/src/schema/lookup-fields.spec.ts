import { assertType, describe, expect, expectTypeOf, it } from 'vitest'
import * as z from 'zod'

import type { PropsOf } from './type-utils.js'

import { collectExternalFields, defineComponent } from './component.js'
import { getFieldMeta } from './field-meta.js'
import { field } from './fields/index.js'
import { collectLookupFields, defineLookup } from './lookups.js'
import { cms } from './registry.js'
import { defineResolverInput } from './resolvers.js'

const hotels = defineLookup({ name: 'hotels', value: z.string() })
const rooms = defineLookup({ name: 'rooms', value: z.number(), mode: 'tree' })
const products = defineLookup({
  name: 'products',
  value: z.object({ sku: z.string() }),
})

const offerInput = defineResolverInput<{ from: number }>()({
  name: 'offer',
  input: field.object({
    hotels: field.lookup(hotels, { multiple: true }),
    room: field.lookup(rooms).nullable(),
  }),
})

const roomInput = defineResolverInput<{ beds: number }>()({
  name: 'room',
  input: field.lookup(rooms),
})

const scopedInput = defineResolverInput<{ from: number }>()({
  name: 'scoped',
  input: field.object({
    target: field.discriminatedUnion('kind', [
      field.object({ kind: z.literal('hotel'), hotel: field.lookup(hotels) }),
      field.object({ kind: z.literal('room'), room: field.lookup(rooms) }),
    ]),
  }),
})

const lookupsSchema = defineComponent({
  type: 'lookups',
  props: field.object({
    single: field.lookup(hotels, { label: 'Hotel' }),
    many: field.lookup(hotels, { label: 'Hotels', multiple: true }),
    nullable: field.lookup(rooms).nullable(),
    optional: field.lookup(rooms).optional(),
    withDefault: field.lookup(hotels).nullable().default(null),
    rows: field.array(field.object({ hotel: field.lookup(hotels) })),
    target: field.discriminatedUnion('kind', [
      field.object({ kind: z.literal('hotel'), hotel: field.lookup(hotels) }),
      field.object({ kind: z.literal('room'), room: field.lookup(rooms) }),
    ]),
    either: field.union([
      field.object({ hotel: field.lookup(hotels) }),
      field.object({ room: field.lookup(rooms) }),
    ]),
    primitive: field.union([field.lookup(hotels), field.lookup(rooms)]),
    offer: field.external(offerInput),
    roomOnly: field.external(roomInput),
    scoped: field.external(scopedInput),
  }),
})

const search = { lookup: 'hotels', mode: 'search', multiple: false }
const tree = { lookup: 'rooms', mode: 'tree', multiple: false }

describe('field.lookup', () => {
  it('registers lookup meta on a fresh schema', () => {
    expect(
      getFieldMeta(field.lookup(hotels, { placeholder: 'Search…' })),
    ).toEqual({
      placeholder: 'Search…',
      widget: 'lookup',
      lookup: { name: 'hotels', mode: 'search' },
    })
    expect(cms.get(hotels.value)).toBeUndefined()
  })

  it('keeps separate labels for fields sharing one contract', () => {
    const json = z.toJSONSchema(lookupsSchema.props, { io: 'input' }) as {
      properties: Record<string, { title?: string; type?: string }>
    }
    expect(json.properties['single']).toMatchObject({
      title: 'Hotel',
      type: 'string',
    })
    expect(json.properties['many']).toMatchObject({
      title: 'Hotels',
      type: 'array',
    })
  })

  it('accepts primitive contracts only', () => {
    assertType<z.ZodType>(
      // @ts-expect-error object values need `customField.lookup` and a control
      field.lookup(products),
    )
  })
})

describe('collectLookupFields', () => {
  it('finds lookups behind wrappers, in arrays, unions and external inputs', () => {
    expect(collectLookupFields(lookupsSchema.props)).toEqual([
      { ...search, path: ['single'] },
      { ...search, path: ['many'], multiple: true },
      { ...tree, path: ['nullable'] },
      { ...tree, path: ['optional'] },
      { ...search, path: ['withDefault'] },
      { ...search, path: ['rows', '*', 'hotel'] },
      {
        ...search,
        path: ['target', 'hotel'],
        branches: [{ path: ['target'], key: 'kind', values: ['hotel'] }],
      },
      {
        ...tree,
        path: ['target', 'room'],
        branches: [{ path: ['target'], key: 'kind', values: ['room'] }],
      },
      {
        ...search,
        path: ['either', 'hotel'],
        branches: [{ path: ['either'], key: 'hotel' }],
      },
      {
        ...tree,
        path: ['either', 'room'],
        branches: [{ path: ['either'], key: 'room' }],
      },
      { ...search, path: ['primitive'] },
      { ...tree, path: ['primitive'] },
      { ...search, path: ['offer', 'hotels'], multiple: true },
      { ...tree, path: ['offer', 'room'] },
      { ...tree, path: ['roomOnly'] },
      {
        ...search,
        path: ['scoped', 'target', 'hotel'],
        branches: [
          { path: ['scoped', 'target'], key: 'kind', values: ['hotel'] },
        ],
      },
      {
        ...tree,
        path: ['scoped', 'target', 'room'],
        branches: [
          { path: ['scoped', 'target'], key: 'kind', values: ['room'] },
        ],
      },
    ])
  })

  it('finds lookups on both sides of an intersection', () => {
    const schema = field.object({
      stay: field
        .object({ hotel: field.lookup(hotels) }, { label: 'Hotel' })
        .and(field.object({ room: field.lookup(rooms) }, { label: 'Room' })),
    })

    expect(collectLookupFields(schema)).toEqual([
      { ...search, path: ['stay', 'hotel'] },
      { ...tree, path: ['stay', 'room'] },
    ])
  })

  it('leaves external field collection intact', () => {
    expect(
      collectExternalFields(lookupsSchema.props).map((f) => f.path.join('.')),
    ).toEqual(['offer', 'roomOnly', 'scoped'])
  })
})

describe('PropsOf with lookups', () => {
  type Props = PropsOf<typeof lookupsSchema>

  it('infers the contract value types', () => {
    expectTypeOf<Props['single']>().toEqualTypeOf<string>()
    expectTypeOf<Props['many']>().toEqualTypeOf<string[]>()
    expectTypeOf<Props['nullable']>().toEqualTypeOf<number | null>()
    expectTypeOf<Props['optional']>().toEqualTypeOf<number | undefined>()
    expectTypeOf<Props['withDefault']>().toEqualTypeOf<string | null>()
    expectTypeOf<Props['rows'][number]['hotel']>().toEqualTypeOf<string>()
    expectTypeOf<Props['primitive']>().toEqualTypeOf<string | number>()
  })

  it('infers union branches and external inputs', () => {
    expectTypeOf<Props['target']>().toEqualTypeOf<
      { kind: 'hotel'; hotel: string } | { kind: 'room'; room: number }
    >()
    expectTypeOf<Props['offer']['input']>().toEqualTypeOf<{
      hotels: string[]
      room: number | null
    }>()
    expectTypeOf<Props['roomOnly']['input']>().toEqualTypeOf<number>()
  })
})
