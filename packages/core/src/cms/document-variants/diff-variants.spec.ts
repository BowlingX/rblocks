import { describe, expect, it } from 'vitest'

import type { DocumentVariantFragment as DocumentVariantData } from '#gql/graphql.js'

import type { VariantFormItem } from './variant-schema.js'

import { diffVariants } from './diff-variants.js'

type VariantSeed = Partial<DocumentVariantData> &
  Pick<DocumentVariantData, 'rowId' | 'displayName' | 'orderIndex'>

function makeVariant(seed: VariantSeed): DocumentVariantData {
  return {
    __typename: 'DocumentVariant',
    documentId: '00000000-0000-0000-0000-00000000aaaa',
    startAt: null,
    endAt: null,
    status: 'draft',
    ...seed,
  } as DocumentVariantData
}

function asFormItem(v: DocumentVariantData): VariantFormItem {
  return {
    rowId: v.rowId,
    displayName: v.displayName,
    startAt: v.startAt ?? undefined,
    endAt: v.endAt ?? undefined,
  }
}

function pickLowestKey(
  original: DocumentVariantData[],
  updates: { rowId: string; orderIndex?: string | null }[],
): string {
  const post = original.map((v) => {
    const u = updates.find((x) => x.rowId === v.rowId)
    return { rowId: v.rowId, orderIndex: u?.orderIndex ?? v.orderIndex }
  })
  let best = post[0]!
  for (const v of post) {
    if (v.orderIndex < best.orderIndex) best = v
  }
  return best.rowId
}

describe('diffVariants', () => {
  it('preserves the existing baseline when a new variant is added below it', () => {
    const baseline = makeVariant({
      rowId: 'baseline',
      displayName: 'Default',
      orderIndex: 'a0',
    })
    const formItems: VariantFormItem[] = [
      asFormItem(baseline),
      {
        rowId: 'new-row',
        displayName: 'Holiday',
        startAt: undefined,
        endAt: undefined,
      },
    ]

    const result = diffVariants([baseline], formItems)

    expect(result.toUpdate).toEqual([])
    expect(result.toDelete).toEqual([])
    expect(result.toCreate).toHaveLength(1)
    const created = result.toCreate[0]!
    expect(created.variantId).toBe('new-row')
    expect(created.orderIndex! > baseline.orderIndex).toBe(true)
  })

  it('stacks multiple new variants above the existing max', () => {
    const baseline = makeVariant({
      rowId: 'baseline',
      displayName: 'Default',
      orderIndex: 'a0',
    })
    const formItems: VariantFormItem[] = [
      asFormItem(baseline),
      {
        rowId: 'new-a',
        displayName: 'A',
        startAt: undefined,
        endAt: undefined,
      },
      {
        rowId: 'new-b',
        displayName: 'B',
        startAt: undefined,
        endAt: undefined,
      },
    ]

    const result = diffVariants([baseline], formItems)

    expect(result.toUpdate).toEqual([])
    expect(result.toCreate).toHaveLength(2)
    const [a, b] = result.toCreate
    expect(a!.orderIndex! > baseline.orderIndex).toBe(true)
    expect(b!.orderIndex! > a!.orderIndex!).toBe(true)
  })

  it('emits no update for an existing variant whose orderIndex stays', () => {
    const baseline = makeVariant({
      rowId: 'baseline',
      displayName: 'Default',
      orderIndex: 'a0',
    })
    const top = makeVariant({
      rowId: 'top',
      displayName: 'Top',
      orderIndex: 'a1',
    })

    // Form order is ASC by orderIndex (baseline on top, overrides below).
    const formItems: VariantFormItem[] = [asFormItem(baseline), asFormItem(top)]

    const result = diffVariants([baseline, top], formItems)

    expect(result.toUpdate).toEqual([])
    expect(result.toCreate).toEqual([])
    expect(result.toDelete).toEqual([])
  })

  it('rewrites only the moved item when swapping two adjacent variants', () => {
    // Originals: a('a0') < b('a1'). Form swaps them.
    // `b` is now at slot 0, must take a key < its old `'a1'`; only `b`
    // updates. `a` keeps its `'a0'`-or-higher key as slot 1 (still > prev).
    // After save, `b` is the new baseline — the user's explicit intent —
    // but `a`'s row was NOT touched.
    const a = makeVariant({
      rowId: 'a',
      displayName: 'A',
      orderIndex: 'a0',
    })
    const b = makeVariant({
      rowId: 'b',
      displayName: 'B',
      orderIndex: 'a1',
    })

    const result = diffVariants([a, b], [asFormItem(b), asFormItem(a)])

    expect(result.toCreate).toEqual([])
    expect(result.toDelete).toEqual([])
    expect(result.toUpdate).toHaveLength(1)
    expect(result.toUpdate[0]!.rowId).toBe('b')
    expect(result.toUpdate[0]!.orderIndex! < a.orderIndex).toBe(true)
  })

  it('emits exactly one update when one item moves to a new slot', () => {
    const a = makeVariant({ rowId: 'a', displayName: 'A', orderIndex: 'a0' })
    const m = makeVariant({ rowId: 'm', displayName: 'M', orderIndex: 'a5' })
    const z = makeVariant({ rowId: 'z', displayName: 'Z', orderIndex: 'a9' })

    // Form drags `a` from the top to between `m` and `z`. Two of the three
    // existing keys are still valid in their new slot (one is enough to
    // anchor the others); only one variant needs a rewrite to make the
    // ASC ordering match the form. The algorithm prefers to keep existing
    // keys, so `m` (the new slot-0 occupant) takes a smaller-than-'a0'
    // key, and `a` + `z` keep their server keys verbatim.
    const result = diffVariants(
      [a, m, z],
      [asFormItem(m), asFormItem(a), asFormItem(z)],
    )

    expect(result.toCreate).toEqual([])
    expect(result.toDelete).toEqual([])
    expect(result.toUpdate).toHaveLength(1)
    expect(pickLowestKey([a, m, z], result.toUpdate)).toBe('m')
  })

  it('inserts a new variant in the middle using neighbour keys, no updates', () => {
    const a = makeVariant({ rowId: 'a', displayName: 'A', orderIndex: 'a0' })
    const b = makeVariant({ rowId: 'b', displayName: 'B', orderIndex: 'a5' })
    const c = makeVariant({ rowId: 'c', displayName: 'C', orderIndex: 'a9' })

    const result = diffVariants(
      [a, b, c],
      [
        asFormItem(a),
        {
          rowId: 'new',
          displayName: 'New',
          startAt: undefined,
          endAt: undefined,
        },
        asFormItem(b),
        asFormItem(c),
      ],
    )

    expect(result.toUpdate).toEqual([])
    expect(result.toDelete).toEqual([])
    expect(result.toCreate).toHaveLength(1)
    const created = result.toCreate[0]!
    expect(created.variantId).toBe('new')
    expect(created.orderIndex! > a.orderIndex).toBe(true)
    expect(created.orderIndex! < b.orderIndex).toBe(true)
  })

  it('does not flip baseline when the user reorders only the bottom variants', () => {
    const baseline = makeVariant({
      rowId: 'baseline',
      displayName: 'Default',
      orderIndex: 'a0',
    })
    const v1 = makeVariant({ rowId: 'v1', displayName: 'V1', orderIndex: 'a3' })
    const v2 = makeVariant({ rowId: 'v2', displayName: 'V2', orderIndex: 'a5' })
    const v3 = makeVariant({ rowId: 'v3', displayName: 'V3', orderIndex: 'a7' })
    const v4 = makeVariant({ rowId: 'v4', displayName: 'V4', orderIndex: 'a9' })

    // Form swaps v3 and v4 (the bottom two).
    const result = diffVariants(
      [baseline, v1, v2, v3, v4],
      [
        asFormItem(baseline),
        asFormItem(v1),
        asFormItem(v2),
        asFormItem(v4),
        asFormItem(v3),
      ],
    )

    const baselineUpdate = result.toUpdate.find((u) => u.rowId === 'baseline')
    expect(baselineUpdate).toBeUndefined()
    const baselineHolderAfter = pickLowestKey(
      [baseline, v1, v2, v3, v4],
      result.toUpdate,
    )
    expect(baselineHolderAfter).toBe('baseline')
  })

  it('emits no diff for a no-op save with three variants', () => {
    const a = makeVariant({ rowId: 'a', displayName: 'A', orderIndex: 'a0' })
    const b = makeVariant({ rowId: 'b', displayName: 'B', orderIndex: 'a5' })
    const c = makeVariant({ rowId: 'c', displayName: 'C', orderIndex: 'a9' })

    const result = diffVariants(
      [a, b, c],
      [asFormItem(a), asFormItem(b), asFormItem(c)],
    )

    expect(result.toUpdate).toEqual([])
    expect(result.toCreate).toEqual([])
    expect(result.toDelete).toEqual([])
  })

  it('deletes variants removed from the form when others remain', () => {
    const a = makeVariant({
      rowId: 'a',
      displayName: 'A',
      orderIndex: 'a0',
    })
    const b = makeVariant({
      rowId: 'b',
      displayName: 'B',
      orderIndex: 'a1',
    })

    const result = diffVariants([a, b], [asFormItem(b)])

    expect(result.toDelete).toEqual(['a'])
    expect(result.toUpdate).toEqual([])
    expect(result.toCreate).toEqual([])
  })
})
