import { describe, expect, it } from 'vitest'

import type { ResolvedTreeRow } from '#tools/resolve-row.js'

import { STAMPS } from '#tools/__fixtures__/stamps.js'
import { ToolError } from '#tools/result.js'

import {
  selectVariant,
  type VariantRow,
  type VariantSummary,
  variantsOf,
} from './resolve.js'

function row(
  rowId: string,
  displayName: string,
  orderIndex: string,
): VariantRow {
  return {
    rowId,
    displayName,
    orderIndex,
    startAt: null,
    endAt: null,
    status: 'draft',
  }
}

const folder = {
  __typename: 'DocumentFolder',
  rowId: 'r1',
  name: 'Home',
  ...STAMPS,
} satisfies ResolvedTreeRow

function node(nodes: (VariantRow | null)[]) {
  return {
    __typename: 'PageNode',
    rowId: 'r1',
    name: 'Home',
    ...STAMPS,
    slugPath: 'home',
    type: 'page',
    documentId: 'd1',
    defaultVariant: { rowId: 'v1' },
    document: { documentVariants: { nodes } },
  } satisfies ResolvedTreeRow
}

function variant(overrides: Partial<VariantSummary>): VariantSummary {
  return {
    variantId: 'v1',
    displayName: 'Default',
    startAt: null,
    endAt: null,
    status: 'draft',
    isBaseline: false,
    ...overrides,
  }
}

describe('variantsOf', () => {
  it('flags the first row (the lowest orderIndex) as the baseline', () => {
    const result = variantsOf(
      node([row('v1', 'Default', 'a0'), row('v2', 'Christmas', 'a1')]),
    )

    expect(result.map((entry) => [entry.variantId, entry.isBaseline])).toEqual([
      ['v1', true],
      ['v2', false],
    ])
  })

  it('skips null rows rather than reporting holes', () => {
    expect(variantsOf(node([null]))).toEqual([])
  })

  it('reports nothing for a folder row, which carries no document', () => {
    expect(variantsOf(folder)).toEqual([])
    expect(variantsOf(null)).toEqual([])
  })
})

describe('selectVariant', () => {
  const variants = [
    variant({ variantId: 'v1', isBaseline: true }),
    variant({ variantId: 'v2', displayName: 'Christmas' }),
  ]

  it('falls back to what the editor opens when none is requested', () => {
    expect(selectVariant(variants, undefined, 'v2')).toBe('v2')
  })

  it('honours a variant belonging to the document', () => {
    expect(selectVariant(variants, 'v1', 'v2')).toBe('v1')
  })

  // A silent fallback would land the edit in a different collaboration room.
  it('refuses a variant from another document instead of falling back', () => {
    expect(() => selectVariant(variants, 'other', 'v1')).toThrow(ToolError)
    expect(() => selectVariant(variants, 'other', 'v1')).toThrow(
      /v1 \(Default\), v2 \(Christmas\)/u,
    )
  })
})
