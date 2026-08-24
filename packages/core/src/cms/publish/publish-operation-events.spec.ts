import { describe, expect, it } from 'vitest'

import { operationChangeAction } from './publish-operation-events.js'

type Change = Parameters<typeof operationChangeAction>[0]

function change(overrides: Record<string, unknown>): Change {
  return {
    event: 'update',
    operation: {
      __typename: 'PublishOperationPublishContent',
      rowId: 'op',
      status: 'pending',
      publish: { status: 'draft' },
      ...overrides,
    },
  } as unknown as Change
}

describe('operationChangeAction', () => {
  it('ignores pending content-sync upserts on the draft', () => {
    expect(operationChangeAction(change({}))).toEqual({ kind: 'ignore' })
  })

  it('writes the draft when a content op settles inside it', () => {
    const settled = change({ status: 'skipped' })
    expect(operationChangeAction(settled)).toEqual({
      kind: 'write',
      publish: { status: 'draft' },
    })
  })

  it('refetches when the op belongs to a submitted publish', () => {
    const applied = change({
      status: 'applied',
      publish: { status: 'applied' },
    })
    expect(operationChangeAction(applied)).toEqual({ kind: 'refetch' })
  })

  it('ignores empty payloads', () => {
    expect(operationChangeAction(null)).toEqual({ kind: 'ignore' })
  })
})
