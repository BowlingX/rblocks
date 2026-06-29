import { gql, InMemoryCache } from '@apollo/client'
import { describe, expect, it } from 'vitest'

import { publishTypePolicy } from './publish-cache-policy.js'

const FRAGMENT = gql`
  fragment PublishCacheTest on Publish {
    rowId
    status
    errorReason
    appliedAt
  }
`

interface PublishShape {
  rowId: string
  status: string
  errorReason: string | null
  appliedAt: string | null
}

function makeCache() {
  return new InMemoryCache({ typePolicies: { Publish: publishTypePolicy } })
}

function write(cache: InMemoryCache, data: PublishShape) {
  cache.writeFragment({
    id: cache.identify({ __typename: 'Publish', rowId: data.rowId }),
    fragment: FRAGMENT,
    data: { __typename: 'Publish', ...data },
  })
}

function read(cache: InMemoryCache, rowId: string) {
  return cache.readFragment<PublishShape>({
    id: cache.identify({ __typename: 'Publish', rowId }),
    fragment: FRAGMENT,
  })
}

const base = { errorReason: null, appliedAt: null }

describe('publishTypePolicy', () => {
  it('ignores a backward status write (stale HTTP clobbering a socket update)', () => {
    const cache = makeCache()
    write(cache, { rowId: 'p1', status: 'applied', ...base })
    write(cache, { rowId: 'p1', status: 'pending', ...base })
    expect(read(cache, 'p1')?.status).toBe('applied')
  })

  it('applies forward status writes', () => {
    const cache = makeCache()
    write(cache, { rowId: 'p1', status: 'pending', ...base })
    write(cache, { rowId: 'p1', status: 'applying', ...base })
    write(cache, { rowId: 'p1', status: 'applied', ...base })
    expect(read(cache, 'p1')?.status).toBe('applied')
  })

  it('does not let a late pending write revert a terminal failed status', () => {
    const cache = makeCache()
    write(cache, {
      rowId: 'p1',
      status: 'failed',
      errorReason: 'boom',
      appliedAt: '2026-01-01T00:00:00Z',
    })
    write(cache, { rowId: 'p1', status: 'pending', ...base })
    const row = read(cache, 'p1')
    expect(row?.status).toBe('failed')
    expect(row?.errorReason).toBe('boom')
    expect(row?.appliedAt).toBe('2026-01-01T00:00:00Z')
  })

  it('keys distinct publishes independently', () => {
    const cache = makeCache()
    write(cache, {
      rowId: 'p1',
      status: 'failed',
      errorReason: 'boom',
      appliedAt: null,
    })
    write(cache, { rowId: 'p2', status: 'pending', ...base })
    expect(read(cache, 'p1')?.status).toBe('failed')
    expect(read(cache, 'p2')?.status).toBe('pending')
  })
})
