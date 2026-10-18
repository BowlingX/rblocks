import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import type { FetchItem } from '../types.js'

import { createLoadingEntryBuilder } from './entry-builders.js'
import { createResolvePipeline } from './resolve-pipeline.js'

const descriptor = {
  path: ['items', '*', 'product'],
  resolver: 'products',
  inputSchema: z.object({}),
  refetch: 'initial' as const,
}

describe('createResolvePipeline', () => {
  it('resolves every field of a batch larger than 2000 fields', async () => {
    const items: FetchItem[] = Array.from({ length: 2001 }, (_, i) => ({
      descriptor,
      nodeId: 'node',
      path: ['items', String(i), 'product'],
      input: i,
    }))
    const pipeline = createResolvePipeline({
      data: new Map(),
      resolve: async (requests) =>
        requests.map(({ inputs }) => ({ data: inputs })),
      loadingEntry: createLoadingEntryBuilder({}),
    })

    const resolved = []
    for await (const update of pipeline.resolveItems(
      new Map([['products', items]]),
    )) {
      if (update.entry.status === 'resolved') resolved.push(update)
    }

    expect(resolved).toHaveLength(2001)
  })
})
