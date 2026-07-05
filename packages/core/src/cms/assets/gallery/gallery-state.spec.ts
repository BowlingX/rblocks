import { describe, expect, it } from 'vitest'

import type { AssetGalleryViewState } from './gallery-state.js'

import {
  buildGalleryVariables,
  DEFAULT_GALLERY_SORT,
  isSearchActive,
} from './gallery-state.js'

function state(
  overrides: Partial<AssetGalleryViewState> = {},
): AssetGalleryViewState {
  return {
    folderId: null,
    search: '',
    sort: DEFAULT_GALLERY_SORT,
    ...overrides,
  }
}

describe('buildGalleryVariables', () => {
  it('scopes to the selected folder when not searching', () => {
    expect(buildGalleryVariables(state({ folderId: 'folder-1' }), 10)).toEqual({
      folderId: 'folder-1',
      search: null,
      sort: 'natural',
      desc: false,
      first: 10,
    })
  })

  it('ignores the folder and trims the term while searching', () => {
    const variables = buildGalleryVariables(
      state({ folderId: 'folder-1', search: '  hero  ' }),
      10,
    )
    expect(variables.folderId).toBeNull()
    expect(variables.search).toBe('hero')
  })

  it('treats blank search terms as folder mode', () => {
    expect(isSearchActive(state({ search: '   ' }))).toBe(false)
    expect(
      buildGalleryVariables(state({ search: '   ' }), 10).search,
    ).toBeNull()
  })

  it.each([
    ['natural', 'asc', 'natural', false],
    ['name', 'asc', 'name', false],
    ['fileType', 'desc', 'content_type', true],
    ['size', 'asc', 'size', false],
    ['createdAt', 'desc', 'created_at', true],
  ] as const)(
    'maps sort %s %s to %s desc=%s',
    (field, direction, sort, desc) => {
      const variables = buildGalleryVariables(
        state({ sort: { field, direction } }),
        10,
      )
      expect(variables.sort).toBe(sort)
      expect(variables.desc).toBe(desc)
    },
  )
})
