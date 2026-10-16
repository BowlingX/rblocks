import { describe, expect, it } from 'vitest'

import { resolveError } from '#schema/resolvers.js'

import { createResolveAction } from './create-resolve-action.js'
import { createResolveBatcher } from './resolve-batch.js'

describe('createResolveBatcher', () => {
  it('rejects only the input a batch resolver marks as failed', async () => {
    const enqueue = createResolveBatcher(async () => [
      { data: ['ok', resolveError('No such collection')] },
    ])
    const [ok, failed] = await Promise.allSettled([
      enqueue('items', 1, '1'),
      enqueue('items', 2, '2'),
    ])
    expect(ok).toEqual({ status: 'fulfilled', value: 'ok' })
    expect(failed).toMatchObject({
      status: 'rejected',
      reason: new Error('No such collection'),
    })
  })

  it('splits a list larger than one resolve call takes', async () => {
    const enqueue = createResolveBatcher(
      createResolveAction([
        { name: 'echo', adapter: async (inputs) => inputs },
      ]),
    )
    const values = Array.from({ length: 2_500 }, (_, i) => i)
    await expect(
      Promise.all(values.map((i) => enqueue('echo', i, String(i)))),
    ).resolves.toEqual(values)
  })
})
