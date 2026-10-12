import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { resolveError } from '#schema/resolvers.js'

import type { FetchItem } from '../types.js'

import { entryBuilderFor } from './entry-builders.js'

const item = (input: unknown): FetchItem => ({
  descriptor: {
    path: ['items'],
    resolver: 'items',
    inputSchema: z.object({}),
    refetch: 'always',
    select: (resolved) => ({ selected: resolved }),
  },
  nodeId: 'node',
  path: ['items'],
  input,
})

describe('entryBuilderFor', () => {
  it('builds an error entry for an input the resolver marks as failed, before select', () => {
    const build = entryBuilderFor({ data: ['ok', resolveError('Gone')] })
    expect(build(item(1), 0)).toMatchObject({
      status: 'resolved',
      data: { selected: 'ok' },
    })
    expect(build(item(2), 1)).toMatchObject({ status: 'error', error: 'Gone' })
  })
})
