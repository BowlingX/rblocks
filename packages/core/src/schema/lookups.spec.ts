import { assertType, describe, expect, it } from 'vitest'
import * as z from 'zod'

import { lookupValueKey } from './lookup-options.js'
import {
  defineLookup,
  defineLookupResolver,
  flattenLookupTree,
  type LookupOption,
  type LookupResolver,
} from './lookups.js'

const signal = new AbortController().signal
const context = { signal, limit: 20 }

const seasons: LookupOption<string>[] = [
  { value: 'low', label: 'Low season', description: 'November to March' },
  { value: 'high', label: 'High season', description: 'July and August' },
  { value: 'peak', label: 'Peak', description: 'Christmas week' },
]

const rooms: LookupOption<number>[] = [
  { value: 1, label: 'Rooms', selectable: false },
  { value: 11, label: 'Deluxe sea view', parent: 1 },
  { value: 2, label: 'Suites', selectable: false },
  { value: 21, label: 'Caldera suite', parent: 2 },
  { value: 22, label: 'Honeymoon suite', parent: 2 },
]

describe('defineLookup', () => {
  it('defaults to search mode', () => {
    expect(defineLookup({ name: 'hotels', value: z.string() }).mode).toBe(
      'search',
    )
  })
})

describe('defineLookupResolver', () => {
  it('passes search and resolve through in search mode', async () => {
    const lookup = defineLookup({ name: 'hotels', value: z.string() })
    const resolver = defineLookupResolver(lookup, {
      search: async (query) => [{ value: query, label: query.toUpperCase() }],
      resolve: async (values) => values.map((v) => ({ value: v, label: v })),
    })
    await expect(resolver.search('ber', context)).resolves.toEqual([
      { value: 'ber', label: 'BER' },
    ])
    await expect(resolver.resolve(['a'], { signal })).resolves.toEqual([
      { value: 'a', label: 'a' },
    ])
  })

  it('derives search and resolve from a list', async () => {
    const lookup = defineLookup({
      name: 'seasons',
      value: z.string(),
      mode: 'list',
    })
    const resolver = defineLookupResolver(lookup, { list: async () => seasons })

    await expect(resolver.search('', context)).resolves.toEqual(seasons)
    await expect(resolver.search('AUGUST', context)).resolves.toEqual([
      seasons[1],
    ])
    await expect(
      resolver.resolve(['peak', 'gone'], { signal }),
    ).resolves.toEqual([seasons[2]])
  })

  it('refuses a list above the cap', async () => {
    const lookup = defineLookup({
      name: 'big',
      value: z.number(),
      mode: 'list',
    })
    const resolver = defineLookupResolver(lookup, {
      list: async () =>
        Array.from({ length: 1001 }, (_, i) => ({ value: i, label: `${i}` })),
    })
    await expect(resolver.search('', context)).rejects.toThrow(/search mode/u)
  })

  it('keeps the ancestors of tree matches', async () => {
    const lookup = defineLookup({
      name: 'rooms',
      value: z.number(),
      mode: 'tree',
    })
    const resolver = defineLookupResolver(lookup, { list: async () => rooms })
    const found = await resolver.search('honeymoon', context)
    expect(found.map((o) => o.value)).toEqual([2, 22])
  })

  it('refuses a tree with an unknown parent or a cycle', async () => {
    const lookup = defineLookup({
      name: 'rooms',
      value: z.number(),
      mode: 'tree',
    })
    const orphan = defineLookupResolver(lookup, {
      list: async () => [{ value: 1, label: 'Orphan', parent: 9 }],
    })
    const cycle = defineLookupResolver(lookup, {
      list: async () => [
        { value: 1, label: 'A', parent: 2 },
        { value: 2, label: 'B', parent: 1 },
      ],
    })
    await expect(orphan.search('', context)).rejects.toThrow(/unknown parent/u)
    await expect(cycle.search('', context)).rejects.toThrow(/cycle/u)
  })

  it('refuses an option listed twice', async () => {
    const lookup = defineLookup({
      name: 'rooms',
      value: z.number(),
      mode: 'tree',
    })
    const twice = defineLookupResolver(lookup, {
      list: async () => [
        { value: 1, label: 'A' },
        { value: 1, label: 'B', parent: 1 },
      ],
    })
    await expect(twice.search('', context)).rejects.toThrow(/duplicate option/u)
  })

  it('types the implementation by mode', () => {
    const list = defineLookup({ name: 'l', value: z.string(), mode: 'list' })
    const search = defineLookup({ name: 's', value: z.string() })
    assertType<LookupResolver>(
      defineLookupResolver(list, {
        // @ts-expect-error list lookups implement `list`
        search: async () => [],
      }),
    )
    assertType<LookupResolver>(
      defineLookupResolver(search, {
        // @ts-expect-error search lookups implement `search` and `resolve`
        list: async () => [],
      }),
    )
    assertType<LookupResolver>(
      defineLookupResolver(search, {
        search: async () => [],
        // @ts-expect-error values are typed by the contract
        resolve: async (values: number[]) =>
          values.map(() => ({ value: 'x', label: 'x' })),
      }),
    )
  })
})

describe('flattenLookupTree', () => {
  it('flattens nested options, parents before children', () => {
    expect(
      flattenLookupTree([
        {
          value: 1,
          label: 'Rooms',
          selectable: false,
          children: [{ value: 11, label: 'Deluxe sea view' }],
        },
        {
          value: 2,
          label: 'Suites',
          children: [{ value: 21, label: 'Caldera' }],
        },
      ]),
    ).toEqual([
      { value: 1, label: 'Rooms', selectable: false },
      { value: 11, label: 'Deluxe sea view', parent: 1 },
      { value: 2, label: 'Suites' },
      { value: 21, label: 'Caldera', parent: 2 },
    ])
  })

  it('maps any nested shape', () => {
    interface Category {
      id: string
      title: string
      items?: Category[]
    }
    const data: Category[] = [
      {
        id: 'dining',
        title: 'Dining',
        items: [{ id: 'dining.half', title: 'Half board' }],
      },
    ]
    expect(
      flattenLookupTree(data, {
        children: (node) => node.items,
        option: (node) => ({
          value: node.id,
          label: node.title,
          selectable: !node.items,
        }),
      }),
    ).toEqual([
      { value: 'dining', label: 'Dining', selectable: false },
      {
        value: 'dining.half',
        label: 'Half board',
        selectable: true,
        parent: 'dining',
      },
    ])
  })
})

describe('lookupValueKey', () => {
  it('ignores key order and the Yjs item id, but not the value type', () => {
    expect(lookupValueKey({ a: 1, b: { c: 2, d: 3 } })).toBe(
      lookupValueKey({ __id: 'x', b: { d: 3, c: 2 }, a: 1 }),
    )
    expect(lookupValueKey(1)).not.toBe(lookupValueKey('1'))
  })
})
