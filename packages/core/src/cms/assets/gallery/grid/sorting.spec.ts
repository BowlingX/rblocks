import { describe, expect, it } from 'vitest'

import { DEFAULT_GALLERY_SORT } from '../gallery-state.js'
import { galleryFromSortingState, sortingStateFromGallery } from './sorting.js'

describe('sortingStateFromGallery', () => {
  it.each([
    ['name', 'asc', false],
    ['fileType', 'desc', true],
    ['size', 'asc', false],
    ['createdAt', 'desc', true],
  ] as const)(
    'maps %s %s to a single column sort',
    (field, direction, desc) => {
      expect(sortingStateFromGallery({ field, direction })).toEqual([
        { id: field, desc },
      ])
    },
  )

  it('maps natural sort to an unsorted column state', () => {
    expect(
      sortingStateFromGallery({ field: 'natural', direction: 'asc' }),
    ).toEqual([])
  })
})

describe('galleryFromSortingState', () => {
  it('falls back to the natural default sort for an empty state', () => {
    expect(galleryFromSortingState([])).toEqual(DEFAULT_GALLERY_SORT)
    expect(galleryFromSortingState([])).toEqual({
      field: 'natural',
      direction: 'asc',
    })
  })

  it('falls back to the default sort for unknown column ids', () => {
    expect(galleryFromSortingState([{ id: 'thumbnail', desc: false }])).toEqual(
      DEFAULT_GALLERY_SORT,
    )
  })

  it.each([
    ['name', false, 'asc'],
    ['fileType', true, 'desc'],
    ['size', false, 'asc'],
    ['createdAt', true, 'desc'],
  ] as const)('maps column %s desc=%s to %s', (id, desc, direction) => {
    expect(galleryFromSortingState([{ id, desc }])).toEqual({
      field: id,
      direction,
    })
  })

  it('reads only the primary sort entry', () => {
    expect(
      galleryFromSortingState([
        { id: 'size', desc: true },
        { id: 'name', desc: false },
      ]),
    ).toEqual({ field: 'size', direction: 'desc' })
  })

  it('round-trips every column sort state', () => {
    for (const field of ['name', 'fileType', 'size', 'createdAt'] as const) {
      for (const direction of ['asc', 'desc'] as const) {
        const sort = { field, direction }
        expect(galleryFromSortingState(sortingStateFromGallery(sort))).toEqual(
          sort,
        )
      }
    }
  })

  it('round-trips natural sort through the empty column state', () => {
    expect(
      galleryFromSortingState(
        sortingStateFromGallery({ field: 'natural', direction: 'asc' }),
      ),
    ).toEqual(DEFAULT_GALLERY_SORT)
  })
})
