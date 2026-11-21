import { deepObserverCount } from '@rblocks/core/internal/yjs/__tests__/observers.js'
import { expect, it, vi } from 'vitest'
import * as Y from 'yjs'

import { stubCredential } from '#auth/__fixtures__/credential.js'

import { readLiveFields } from './live-document.js'
import { readLiveDocument } from './read-live.js'

const roomFake = vi.hoisted(() => ({ ydoc: null as unknown }))

vi.mock('#collab/pool.js', () => ({
  withDocumentRoom: (_options: unknown, fn: (doc: unknown) => unknown) =>
    Promise.resolve(fn(roomFake.ydoc)),
}))

const options = {
  collabUrl: 'ws://collab',
  credential: stubCredential('token'),
  variantId: 'v1',
  user: () => Promise.reject(new Error('not joined')),
  documentId: 'd1',
  registry: {},
}

it('leaves no observers on the pooled document between reads', async () => {
  const ydoc = new Y.Doc()
  roomFake.ydoc = ydoc

  const first = await readLiveDocument(options, readLiveFields)
  expect(first.content).toBeDefined()
  expect(deepObserverCount(ydoc.getMap('structure'))).toBe(0)

  await readLiveDocument(options, readLiveFields)

  expect(deepObserverCount(ydoc.getMap('structure'))).toBe(0)
  expect(deepObserverCount(ydoc.getMap('values'))).toBe(0)
})
