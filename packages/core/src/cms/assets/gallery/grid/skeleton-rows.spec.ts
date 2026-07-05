import { describe, expect, it } from 'vitest'

import { initialSkeletonRows, loadMoreSkeletonRows } from './skeleton-rows.js'

describe('initialSkeletonRows', () => {
  it.each([
    [null, 6],
    [0, 1],
    [1, 1],
    [4, 4],
    [6, 6],
    [100, 6],
  ])('maps a total of %s to %s rows', (totalCount, expected) => {
    expect(initialSkeletonRows(totalCount)).toBe(expected)
  })
})

describe('loadMoreSkeletonRows', () => {
  it.each([
    [null, 0, 3],
    [null, 97, 3],
    [100, 50, 3],
    [100, 98, 2],
    [100, 99, 1],
    [100, 100, 1],
  ])(
    'maps total %s with %s loaded rows to %s rows',
    (totalCount, loadedRows, expected) => {
      expect(loadMoreSkeletonRows(totalCount, loadedRows)).toBe(expected)
    },
  )
})
