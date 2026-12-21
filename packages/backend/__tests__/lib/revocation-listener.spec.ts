import type { PostGraphileInstance } from 'postgraphile'

import { expect, test, vi } from 'vitest'

import { listenForRevocations } from '#lib/revocation-listener.js'
import { revalidateSocket } from '#lib/socket-revalidation.js'

function watchedSocket(userId: string) {
  const current = vi.fn(async (_fresh: boolean) => [])
  const stop = revalidateSocket({ readyState: 1, close() {} }, [], current, {
    userId,
    clientId: null,
  })
  return { current, [Symbol.dispose]: stop }
}

async function* interrupted() {
  yield JSON.stringify({ userId: 'first' })
  throw new Error('Underlying pubsub channel interrupted')
}

async function* listening() {
  yield JSON.stringify({ userId: 'second' })
}

test('listens again after losing its connection and re-checks every socket, until it is released', async () => {
  using first = watchedSocket('first')
  using second = watchedSocket('second')
  const subscribe = vi
    .fn()
    .mockImplementationOnce(interrupted)
    .mockImplementationOnce(() => {
      expect(first.current).toHaveBeenCalledOnce()
      expect(second.current).not.toHaveBeenCalled()
      return listening()
    })
  listenForRevocations({
    getResolvedPreset: () => ({
      pgServices: [{ pgSubscriber: { subscribe } }],
    }),
  } as unknown as PostGraphileInstance)

  await vi.waitFor(() => expect(second.current).toHaveBeenCalledTimes(2), 5000)
  expect(first.current).toHaveBeenCalledTimes(2)
  expect(subscribe).toHaveBeenCalledTimes(2)
})

test('stops once the subscriber was released', async () => {
  const subscribe = vi
    .fn()
    .mockImplementationOnce(interrupted)
    .mockImplementation(() => {
      throw new Error('This PgSubscriber has been released.')
    })
  listenForRevocations({
    getResolvedPreset: () => ({
      pgServices: [{ pgSubscriber: { subscribe } }],
    }),
  } as unknown as PostGraphileInstance)

  await vi.waitFor(() => expect(subscribe).toHaveBeenCalledTimes(2), 5000)
  await new Promise((resolve) => setTimeout(resolve, 1500))
  expect(subscribe).toHaveBeenCalledTimes(2)
})
