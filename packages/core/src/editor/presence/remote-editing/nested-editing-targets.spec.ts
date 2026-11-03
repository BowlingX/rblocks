import { describe, expect, it } from 'vitest'

import { dropNestedTargets } from './nested-editing-targets.js'

function element(...children: Element[]) {
  return {
    contains: (other: Element) => children.includes(other),
  } as unknown as Element
}

const ada = { name: 'Ada', color: '#aa3355', parallel: false }

describe('dropNestedTargets', () => {
  it("keeps only a participant's innermost marker", () => {
    const field = element()
    const node = element(field)
    const nodeClaim = { target: ada, element: node }
    const fieldClaim = { target: { ...ada, path: 'body' }, element: field }
    const onField = { target: ada, element: field }
    expect(dropNestedTargets([nodeClaim, fieldClaim])).toEqual([fieldClaim])
    expect(dropNestedTargets([onField, fieldClaim])).toEqual([fieldClaim])
  })

  it('keeps markers of other participants and shared claims', () => {
    const field = element()
    const node = element(field)
    const grace = { target: { ...ada, name: 'Grace' }, element: node }
    const shared = { target: { ...ada, parallel: true }, element: node }
    const fieldClaim = { target: { ...ada, path: 'body' }, element: field }
    expect(dropNestedTargets([grace, shared, fieldClaim])).toEqual([
      grace,
      shared,
      fieldClaim,
    ])
  })
})
