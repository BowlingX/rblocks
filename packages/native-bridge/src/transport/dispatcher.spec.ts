import { expect, it, vi } from 'vitest'

import { failure, message, nativeMessages } from '#protocol'

import { BridgeError } from './bridge-error.js'
import { createDispatcher } from './dispatcher.js'

const remove = message('node.remove', { nodeIds: ['hero'] }, 'req-1')
const hover = message('selection.hover', { nodeId: 'hero' })

it('answers a request with the validated reply', async () => {
  const dispatch = createDispatcher(nativeMessages, {
    'node.remove': async ({ nodeIds }) => ({
      nextNodeId: `${nodeIds[0]}-next`,
    }),
  })
  await expect(dispatch(remove)).resolves.toEqual({
    kind: 'reply',
    type: 'node.remove',
    id: 'req-1',
    result: { nextNodeId: 'hero-next' },
  })
})

it('runs an event handler with the parsed payload and answers null', async () => {
  const onHover = vi.fn()
  const dispatch = createDispatcher(nativeMessages, {
    'selection.hover': onHover,
  })
  await expect(dispatch(hover)).resolves.toBeNull()
  expect(onHover).toHaveBeenCalledWith({ nodeId: 'hero' })
})

it('answers an invalid envelope with its failure', async () => {
  const dispatch = createDispatcher(nativeMessages, {})
  await expect(dispatch({ ...remove, payload: {} })).resolves.toMatchObject({
    kind: 'error',
    id: 'req-1',
    error: { code: 'invalid_payload' },
  })
})

it.each([
  [remove, 'req-1'],
  [hover, null],
] as const)(
  'answers $0.type without handler as unsupported',
  async (sent, id) => {
    const dispatch = createDispatcher(nativeMessages, {})
    await expect(dispatch(sent)).resolves.toEqual(
      failure(
        { type: sent.type, id },
        {
          code: 'unsupported',
          message: `No handler for ${sent.type}`,
        },
      ),
    )
  },
)

it('answers a thrown BridgeError with its code', async () => {
  const issues = [{ message: 'Gone', path: ['nodeId'] }]
  const dispatch = createDispatcher(nativeMessages, {
    'node.remove': () => {
      throw new BridgeError({ code: 'not_found', message: 'No hero', issues })
    },
  })
  await expect(dispatch(remove)).resolves.toEqual(
    failure(remove, {
      code: 'not_found',
      message: 'No hero',
      issues,
    }),
  )
})

it.each([
  [new Error('Boom'), 'Boom'],
  ['plain', 'plain'],
])('answers anything else thrown as internal', async (thrown, text) => {
  const dispatch = createDispatcher(nativeMessages, {
    'selection.hover': () => Promise.reject(thrown),
  })
  await expect(dispatch(hover)).resolves.toEqual(
    failure(hover, { code: 'internal', message: text }),
  )
})

it('answers an invalid reply as internal', async () => {
  const dispatch = createDispatcher(nativeMessages, {
    'node.remove': () => ({ nextNodeId: 7 }) as never,
  })
  await expect(dispatch(remove)).resolves.toMatchObject({
    kind: 'error',
    id: 'req-1',
    error: {
      code: 'internal',
      message: 'The node.remove handler returned an invalid reply',
      issues: [{ path: ['nextNodeId'] }],
    },
  })
})
