import type { Pool } from 'pg'

import { logger } from '@rblocks/core/logger'
import { expect, test, vi } from 'vitest'

import {
  dropOversizedAwarenessStates,
  MAX_AWARENESS_CLIENTS_PER_CONNECTION,
  MAX_AWARENESS_STATE_BYTES,
} from '#hocuspocus/awareness-limits.js'
import { createCollaboration } from '#hocuspocus/instance.js'

const user = (name: string) => ({ user: { name, color: '#111111' } })

const socket = { documentName: 'doc-1', socketId: 'socket-1' }
const session = {}

function receiveAwareness(
  collaboration: ReturnType<typeof createCollaboration>,
  states: Map<number, Record<string, unknown>>,
  known = new Map<number, unknown>(),
  connection = session,
) {
  return collaboration.hooks('beforeHandleAwareness', {
    ...socket,
    states,
    connection,
    awareness: { getStates: () => known },
  } as never)
}

const peers = (from: number, count: number) =>
  new Map(
    Array.from(
      { length: count },
      (_, i) => [from + i, user(`peer-${from + i}`)] as const,
    ),
  )

test('drops only the oversized peer states from an inbound update', async () => {
  const collaboration = createCollaboration({} as Pool)
  const states = new Map<number, Record<string, unknown>>([
    [1, user('Ada')],
    [2, user('x'.repeat(MAX_AWARENESS_STATE_BYTES))],
    [3, user('Grace')],
  ])

  await receiveAwareness(collaboration, states)

  expect([...states.keys()]).toEqual([1, 3])
})

test('measures the encoded size, keeping a state exactly at the limit', () => {
  const padding =
    MAX_AWARENESS_STATE_BYTES - Buffer.byteLength(JSON.stringify(user('')))
  const states = new Map<number, Record<string, unknown>>([
    [1, user('x'.repeat(padding))],
    [2, user('x'.repeat(padding + 1))],
    [3, user('é'.repeat(padding))],
  ])

  expect(dropOversizedAwarenessStates(states)).toEqual([2, 3])
  expect([...states.keys()]).toEqual([1])
})

test('caps the client ids one connection introduces, keeping echoes of known peers', async () => {
  const collaboration = createCollaboration({} as Pool)
  const known = new Map<number, unknown>([[500, user('Grace')]])
  const fakes = Array.from(
    { length: MAX_AWARENESS_CLIENTS_PER_CONNECTION + 3 },
    (_, i) => [i + 1, user(`fake-${i}`)] as const,
  )
  const states = new Map<number, Record<string, unknown>>([
    ...fakes,
    [500, user('Grace')],
  ])

  await receiveAwareness(collaboration, states, known)

  expect(states.size).toBe(MAX_AWARENESS_CLIENTS_PER_CONNECTION + 1)
  expect(states.has(500)).toBe(true)

  const resent = new Map([[1, user('fake-0')]])
  await receiveAwareness(collaboration, resent, known)
  expect(resent.has(1)).toBe(true)
})

test('warns once per document connection, and again for the next one', async () => {
  const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {})
  const collaboration = createCollaboration({} as Pool)
  const sendOversized = (connection = session) =>
    receiveAwareness(
      collaboration,
      new Map([[1, user('x'.repeat(MAX_AWARENESS_STATE_BYTES))]]),
      new Map(),
      connection,
    )

  await sendOversized()
  await sendOversized()
  expect(warn).toHaveBeenCalledTimes(1)

  await sendOversized({})
  expect(warn).toHaveBeenCalledTimes(2)
  warn.mockRestore()
})

test('keeps the limit of a session while another session of its document on the socket closes', async () => {
  const collaboration = createCollaboration({} as Pool)
  const leaving = {}
  await receiveAwareness(collaboration, peers(1, 1), new Map(), leaving)
  await receiveAwareness(
    collaboration,
    peers(100, MAX_AWARENESS_CLIENTS_PER_CONNECTION),
  )

  await collaboration.hooks('onDisconnect', {
    ...socket,
    requestHeaders: new Headers(),
  } as never)
  const beyond = peers(200, 1)
  await receiveAwareness(collaboration, beyond)

  expect(beyond.size).toBe(0)
})
