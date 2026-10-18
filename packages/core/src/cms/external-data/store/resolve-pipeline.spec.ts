import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import type { FetchItem } from '#cms/external-data/types.js'

import { createLoadingEntryBuilder } from './entry-builders.js'
import { createResolvePipeline } from './resolve-pipeline.js'

const descriptor = {
  path: ['items', '*', 'product'],
  resolver: 'products',
  inputSchema: z.object({}),
  refetch: 'initial' as const,
}

const item = (key: string, input: unknown): FetchItem => ({
  descriptor,
  nodeId: 'node',
  path: ['items', key, 'product'],
  input,
})

function createPipeline() {
  const pipeline = createResolvePipeline({
    data: new Map(),
    resolve: async (requests) =>
      requests.map(({ inputs }) => ({ data: inputs })),
    loadingEntry: createLoadingEntryBuilder({}),
  })
  return async (items: FetchItem[]) => {
    const resolved: unknown[] = []
    for await (const update of pipeline.resolveItems(
      new Map([['products', items]]),
    )) {
      if (update.entry.status === 'resolved') resolved.push(update.entry.data)
    }
    return resolved
  }
}

describe('createResolvePipeline', () => {
  it('resolves every field of a batch larger than 2000 fields', async () => {
    const run = createPipeline()
    const items = Array.from({ length: 2001 }, (_, i) => item(String(i), i))
    expect(await run(items)).toHaveLength(2001)
  })

  it('lets the later of two overlapping requests own the field', async () => {
    const run = createPipeline()
    const [older, newer] = await Promise.all([
      run([item('a', 'old'), item('b', 'b')]),
      run([item('a', 'new')]),
    ])
    expect(newer).toEqual(['new'])
    expect(older).toEqual(['b'])
  })
})
