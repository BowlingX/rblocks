import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { carryItemIds } from './item-ids.js'
import {
  droppedKeyPaths,
  patchProblems,
  withUnionNote,
} from './undeclared-keys.js'

describe('droppedKeyPaths', () => {
  it('reports a key the parse removed, at its full path', () => {
    expect(
      droppedKeyPaths(
        { seo: { title: 'a', tilte: 'b' } },
        { seo: { title: 'a' } },
      ),
    ).toEqual(['seo.tilte'])
  })

  it('addresses array items by index', () => {
    expect(
      droppedKeyPaths(
        { items: [{ ok: 1 }, { ok: 1, nope: 2 }] },
        { items: [{ ok: 1 }, { ok: 1 }] },
      ),
    ).toEqual(['items.1.nope'])
  })

  it('reports an own __proto__ key the parse dropped', () => {
    expect(
      droppedKeyPaths(JSON.parse('{"sku":"A","__proto__":{}}'), { sku: 'A' }),
    ).toEqual(['__proto__'])
  })

  it('reports nothing when the parse kept everything', () => {
    const value = { a: 1, nested: { b: [{ c: 2 }] } }
    expect(droppedKeyPaths(value, structuredClone(value))).toEqual([])
  })

  it('stays quiet when the parsed value is a different shape', () => {
    expect(droppedKeyPaths({ a: 1 }, 'replaced')).toEqual([])
    expect(droppedKeyPaths({ a: { b: 1 } }, { a: null })).toEqual([])
  })

  // A schema that parses into a Date holds none of the written keys, which is
  // a rewrite rather than a set of undeclared ones.
  it('stays quiet when the parse produced a class instance', () => {
    expect(
      droppedKeyPaths({ when: { y: 2026 } }, { when: new Date() }),
    ).toEqual([])
  })
})

describe('patchProblems', () => {
  it('names the union cause when an earlier option drops a declared key', () => {
    const block = z.union([
      z.object({ caption: z.string().optional() }),
      z.object({ image: z.string() }),
    ])

    const {
      messages: [message],
    } = patchProblems(
      { block: { image: 'x' } },
      () => block,
      (path) => `"${path}" is undeclared.`,
    )

    expect(message).toContain('"block.image" is undeclared.')
    expect(message).toContain('an earlier option matched this value first')
  })

  it('keeps the `__id` of list items only for a write that carries them', () => {
    const rows = z.array(
      z.object({
        title: z.string().trim(),
        cells: z.array(z.object({ n: z.number() })),
      }),
    )
    const check = (carry?: typeof carryItemIds) =>
      patchProblems(
        {
          rows: [
            { __id: 'row', title: ' a ', cells: [{ __id: 'cell', n: 1 }] },
          ],
        },
        () => rows,
        (path) => path,
        [],
        carry,
      )

    expect(check(carryItemIds)).toEqual({
      messages: [],
      parsed: {
        rows: [{ __id: 'row', title: 'a', cells: [{ __id: 'cell', n: 1 }] }],
      },
    })
    expect(check().messages).toEqual([
      withUnionNote('rows.0.__id'),
      withUnionNote('rows.0.cells.0.__id'),
    ])
  })

  it('carries no `__id` into a list the parse resized, nor into an object outside a list', () => {
    const shape: Record<string, z.ZodType> = {
      rows: z
        .array(z.object({ title: z.string() }))
        .transform((items) => items.filter((item) => item.title)),
      card: z.object({ title: z.string() }),
    }
    const { messages } = patchProblems(
      {
        rows: [
          { __id: 'a', title: '' },
          { __id: 'b', title: 'kept' },
        ],
        card: { __id: 'c', title: 'card' },
      },
      (key) => shape[key],
      (path) => path,
      [],
      carryItemIds,
    )

    expect(messages).toEqual([
      withUnionNote('rows.0.__id'),
      withUnionNote('card.__id'),
    ])
  })

  it('refuses "" where the field clears to null', () => {
    const card = z.object({
      title: z.string().default(''),
      note: z.string().optional(),
      subtitle: z.string().nullable(),
      tags: z.array(z.object({ label: z.string().nullish() })),
    })
    const lookup = (key: string) => card.shape[key as keyof typeof card.shape]
    const problemsOf = (patch: Record<string, unknown>) =>
      patchProblems(patch, lookup, (path) => path).messages

    expect(problemsOf({ title: '', note: '' })).toEqual([])
    expect(problemsOf({ subtitle: '', tags: [{ label: '' }] })).toEqual([
      '"subtitle" cannot be "": write null to leave it empty.',
      '"tags.0.label" cannot be "": write null to leave it empty.',
    ])
  })
})
