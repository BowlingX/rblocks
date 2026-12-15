import { expect, it } from 'vitest'
import * as z from 'zod'

import { goldenFixtures } from './__fixtures__/golden.js'
import { type Catalog, combineCatalogs, event } from './catalog.js'
import { readMessage } from './envelope.js'
import { message, nativeMessages, pageMessages } from './messages.js'

interface Envelope {
  kind: string
  type: string
  payload: Record<string, unknown>
}

const fixtures = Object.entries(goldenFixtures())

const isMessage = (envelope: object): envelope is Envelope =>
  'payload' in envelope

function senderOf(type: string): Catalog {
  return Object.hasOwn(pageMessages, type) ? pageMessages : nativeMessages
}

const messages = fixtures.flatMap(([name, envelope]) =>
  isMessage(envelope) ? [[name, envelope] as const] : [],
)

it('keeps the page and native vocabularies apart', () => {
  expect(() => combineCatalogs(pageMessages, nativeMessages)).not.toThrow()
})

it('refuses a message type defined twice', () => {
  const ping = { ping: event('Checks the connection.', z.strictObject({})) }
  expect(() => combineCatalogs(ping, { ...ping })).toThrow(
    'Message type ping is defined twice',
  )
})

it('describes every message', () => {
  const definitions = Object.entries({ ...pageMessages, ...nativeMessages })
  const undescribed = definitions.filter(
    ([, { description }]) => description.trim().length < 10,
  )
  expect(undescribed).toEqual([])
})

it.each(messages)('rejects unknown keys in %s', (_name, envelope) => {
  const catalog = senderOf(envelope.type)
  const payload = { ...envelope.payload, unknown: true }
  expect(readMessage(catalog, { ...envelope, payload })).toMatchObject({
    ok: false,
    failure: { error: { code: 'invalid_payload' } },
  })
  expect(readMessage(catalog, { ...envelope, unknown: true })).toMatchObject({
    ok: false,
    failure: { error: { code: 'invalid_envelope' } },
  })
})

it('keeps the generation of a camera within what its marker carries', () => {
  const [, shown] = messages.find(([, { type }]) => type === 'camera.show')!
  const read = (generation: number) =>
    readMessage(nativeMessages, {
      ...shown,
      payload: { ...shown.payload, generation },
    })
  expect(read(1_000_000)).toMatchObject({ ok: true })
  expect(read(1_000_001)).toMatchObject({
    ok: false,
    failure: { error: { code: 'invalid_payload' } },
  })
})

it('builds events and requests', () => {
  expect(message('selection.set', { nodeIds: ['hero'] })).toEqual({
    kind: 'event',
    type: 'selection.set',
    payload: { nodeIds: ['hero'] },
  })
  expect(message('node.remove', { nodeIds: ['hero'] }, 'req-9')).toEqual({
    kind: 'request',
    type: 'node.remove',
    id: 'req-9',
    payload: { nodeIds: ['hero'] },
  })
})

it('takes an IANA time zone in configure and refuses an unknown one', () => {
  const configure = goldenFixtures()['configure.request'] as Envelope
  const withZone = (timeZone: string) =>
    readMessage(nativeMessages, {
      ...configure,
      payload: { ...configure.payload, timeZone },
    })
  expect(withZone('America/New_York')).toMatchObject({ ok: true })
  expect(withZone('Mars/Olympus')).toMatchObject({
    ok: false,
    failure: { error: { code: 'invalid_payload' } },
  })
})
