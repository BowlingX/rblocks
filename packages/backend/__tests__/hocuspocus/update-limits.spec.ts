import { expect, test } from 'vitest'
import * as Y from 'yjs'

import {
  connectionUpdateLimits,
  MAX_NEW_CLIENTS_PER_CONNECTION,
} from '#hocuspocus/update-limits.js'

const UPDATE = 2

function updateFrom(...clientIds: number[]) {
  const merged = clientIds.map((clientId) => {
    const doc = new Y.Doc()
    doc.clientID = clientId
    doc.getMap('values').set(`key-${clientId}`, clientId)
    return Y.encodeStateAsUpdate(doc)
  })
  return { type: UPDATE, payload: Y.mergeUpdates(merged) }
}

const range = (from: number, count: number) =>
  Array.from({ length: count }, (_, index) => from + index)

test('bounds the client ids one connection adds to a document', () => {
  const { assertAcceptable } = connectionUpdateLimits()
  const document = new Y.Doc()
  const connection = {}

  const allowed = updateFrom(...range(1, MAX_NEW_CLIENTS_PER_CONNECTION))
  assertAcceptable(connection, document, allowed)
  assertAcceptable(connection, document, allowed)

  const another = updateFrom(MAX_NEW_CLIENTS_PER_CONNECTION + 1)
  expect(() => assertAcceptable(connection, document, another)).toThrow(
    /Too many new client ids/u,
  )
  assertAcceptable({}, document, another)
})

test('does not count clients the document already holds', () => {
  const { assertAcceptable } = connectionUpdateLimits()
  const document = new Y.Doc()
  const known = updateFrom(...range(1, MAX_NEW_CLIENTS_PER_CONNECTION + 10))
  Y.applyUpdate(document, known.payload)

  expect(() => assertAcceptable({}, document, known)).not.toThrow()
})
