import type { Pool } from 'pg'

import { expect, test } from 'vitest'

import {
  dropOversizedAwarenessStates,
  MAX_AWARENESS_STATE_BYTES,
} from '#hocuspocus/awareness-limits.js'
import { createCollaboration } from '#hocuspocus/instance.js'

const user = (name: string) => ({ user: { name, color: '#111111' } })

test('drops only the oversized peer states from an inbound update', async () => {
  const collaboration = createCollaboration({} as Pool)
  const states = new Map<number, Record<string, unknown>>([
    [1, user('Ada')],
    [2, user('x'.repeat(MAX_AWARENESS_STATE_BYTES))],
    [3, user('Grace')],
  ])

  await collaboration.hooks('beforeHandleAwareness', {
    states,
    documentName: 'doc-1',
    socketId: 'socket-1',
  } as never)

  expect([...states.keys()]).toEqual([1, 3])
})

test('measures the encoded size, keeping a state exactly at the limit', () => {
  const padding =
    MAX_AWARENESS_STATE_BYTES - Buffer.byteLength(JSON.stringify(user('')))
  const states = new Map<number, Record<string, unknown>>([
    [1, user('x'.repeat(padding))],
    [2, user('x'.repeat(padding + 1))],
    [3, user('\u00E9'.repeat(padding))],
  ])

  expect(dropOversizedAwarenessStates(states)).toEqual([2, 3])
  expect([...states.keys()]).toEqual([1])
})
