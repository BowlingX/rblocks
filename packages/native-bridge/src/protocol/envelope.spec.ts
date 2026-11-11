import { expect, it } from 'vitest'
import * as z from 'zod'

import { combineCatalogs, event, request } from './catalog.js'
import {
  envelopeSchema,
  failure,
  readAck,
  readMessage,
  readReply,
  readResult,
  replyTo,
} from './envelope.js'
import { message, nativeMessages, pageMessages } from './messages.js'

const remove = message('node.remove', { nodeIds: ['hero'] }, 'req-1')
const hover = message('selection.hover', { nodeId: null })

it('readMessage reads a valid request and applies defaults', () => {
  const command = message(
    'richtext.command',
    {
      command: {
        type: 'link',
        value: { kind: 'external', href: 'https://example.com' },
      },
    },
    'req-2',
  )
  expect(readMessage(nativeMessages, command)).toEqual({
    ok: true,
    envelope: {
      ...command,
      payload: {
        command: {
          type: 'link',
          value: {
            kind: 'external',
            href: 'https://example.com',
            target: '_self',
          },
        },
      },
    },
  })
})

it.each([null, 'hello', { kind: 'event' }, { type: 7 }])(
  'readMessage refuses %o as no envelope',
  (raw) => {
    expect(readMessage(nativeMessages, raw)).toMatchObject({
      ok: false,
      failure: {
        kind: 'error',
        type: null,
        id: null,
        error: { code: 'invalid_envelope' },
      },
    })
  },
)

it.each(['camera.spin', 'toString', '__proto__'])(
  'readMessage answers %s as an unknown type, keeping the id',
  (type) => {
    expect(readMessage(nativeMessages, { ...remove, type })).toEqual({
      ok: false,
      failure: failure(
        { type, id: 'req-1' },
        {
          code: 'unknown_type',
          message: `Unknown message type ${type}`,
        },
      ),
    })
  },
)

it('readMessage refuses a message of the other side', () => {
  const status = { kind: 'event', type: 'overlay', payload: {} }
  expect(readMessage(nativeMessages, status)).toMatchObject({
    ok: false,
    failure: { error: { code: 'unknown_type' } },
  })
})

it('readMessage reports payload issues with their path', () => {
  const raw = { ...remove, payload: {} }
  expect(readMessage(nativeMessages, raw)).toMatchObject({
    ok: false,
    failure: {
      id: 'req-1',
      error: {
        code: 'invalid_payload',
        issues: [{ code: 'invalid_type', path: ['payload', 'nodeIds'] }],
      },
    },
  })
})

it.each([
  ['a request without id', { ...remove, id: undefined }],
  ['an event sent as request', { ...hover, kind: 'request', id: 'req-3' }],
  ['a request sent as event', { ...remove, kind: 'event', id: undefined }],
])('readMessage refuses %s as invalid envelope', (_name, raw) => {
  expect(readMessage(nativeMessages, raw)).toMatchObject({
    ok: false,
    failure: { error: { code: 'invalid_envelope' } },
  })
})

it('readMessage ignores an id that is no id', () => {
  expect(
    readMessage(nativeMessages, { ...remove, type: 'x', id: 3 }),
  ).toMatchObject({ ok: false, failure: { id: null } })
})

const error = { code: 'not_found', message: 'No node hero' } as const

it('readReply reads the result of a reply', () => {
  const reply = replyTo(remove, { nextNodeId: null })
  expect(readReply(nativeMessages, remove, reply)).toEqual({
    ok: true,
    result: { nextNodeId: null },
  })
})

it('readReply reads the error the other side answered', () => {
  expect(readReply(nativeMessages, remove, failure(remove, error))).toEqual({
    ok: false,
    error,
  })
})

it.each([
  ['another request', failure({ type: 'node.remove', id: 'req-2' }, error)],
  ['another id', replyTo({ type: 'node.remove', id: 'req-2' }, {})],
  ['no envelope', 'ok'],
])('readReply refuses the answer to %s', (_name, raw) => {
  expect(readReply(nativeMessages, remove, raw)).toEqual({
    ok: false,
    error: {
      code: 'invalid_envelope',
      message: 'Answer does not match node.remove',
    },
  })
})

it('readReply refuses an answer to a type it does not know', () => {
  const sent = { type: 'camera.spin', id: 'req-1' } as never
  expect(readReply(pageMessages, sent, replyTo(remove, {}))).toMatchObject({
    ok: false,
    error: { code: 'invalid_envelope' },
  })
})

it('readReply reports reply issues', () => {
  const reply = replyTo(remove, { nextNodeId: 7 })
  expect(readReply(nativeMessages, remove, reply)).toMatchObject({
    ok: false,
    error: {
      code: 'invalid_envelope',
      message: 'Invalid reply to node.remove',
      issues: [{ path: ['result', 'nextNodeId'] }],
    },
  })
})

it.each([null, undefined])(
  'readAck takes %s as the answer to an event',
  (raw) => {
    expect(readAck(hover, raw)).toEqual({ ok: true, result: undefined })
  },
)

it('readAck reads the error the other side answered', () => {
  expect(readAck(hover, failure(hover, error))).toEqual({ ok: false, error })
})

it.each([
  ['a reply', { kind: 'reply' }],
  ['the error of a request', failure(remove, error)],
])('readAck refuses %s', (_name, raw) => {
  expect(readAck(hover, raw)).toMatchObject({
    ok: false,
    error: { code: 'invalid_envelope' },
  })
})

it('readResult validates the result of a request', () => {
  expect(readResult(nativeMessages, 'history.undo', { ran: true })).toEqual({
    ok: true,
    result: { ran: true },
  })
  expect(
    readResult(nativeMessages, 'node.remove', { nextNodeId: 7 }),
  ).toMatchObject({
    ok: false,
    error: {
      message: 'Invalid result of node.remove',
      issues: [{ path: ['nextNodeId'] }],
    },
  })
})

it('readResult refuses a type that takes no reply', () => {
  const type = 'selection.hover' as never
  expect(readResult(nativeMessages, type, {})).toMatchObject({
    ok: false,
    error: { message: 'Answer does not match selection.hover' },
  })
})

it('readReply reports an error answer it cannot read', () => {
  const broken = { kind: 'error', type: 'node.remove', id: 'req-1', error: {} }
  expect(readReply(nativeMessages, remove, broken)).toMatchObject({
    ok: false,
    error: {
      code: 'invalid_envelope',
      message: 'Invalid error answer to node.remove',
    },
  })
})

it('reads two types that share one definition', () => {
  const undo = request('Undoes.', z.strictObject({}), z.strictObject({}))
  const catalog = combineCatalogs({ undo, redo: undo })
  const redo = { kind: 'request', type: 'redo', id: 'req-1', payload: {} }
  expect(readMessage(catalog, { ...redo, type: 'undo' })).toMatchObject({
    ok: true,
  })
  expect(readMessage(catalog, redo)).toMatchObject({ ok: true })
})

it('builds the envelope of a side without requests', () => {
  const pings = { ping: event('Checks the connection.', z.strictObject({})) }
  const schema = envelopeSchema(pings, pings)
  expect(schema.parse({ kind: 'event', type: 'ping', payload: {} })).toEqual({
    kind: 'event',
    type: 'ping',
    payload: {},
  })
})
