import { describe, expect, it } from 'vitest'

import { resolveError } from '#schema/resolvers.js'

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
})
