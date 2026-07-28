import { describe, expect, it } from 'vitest'

import type { AssetGalleryViewState } from './gallery-state.js'

import {
  buildFolderVariables,
  buildSearchVariables,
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
    category: null,
    ...overrides,
  }
}

describe('buildFolderVariables', () => {
  it('scopes to the selected folder', () => {
    expect(buildFolderVariables(state({ folderId: 'folder-1' }), 10)).toEqual({
      folderId: 'folder-1',
      sort: 'natural',
      desc: false,
      category: null,
      first: 10,
    })
  })

  it('passes the picker kinds through so the server narrows the page', () => {
    expect(
      buildFolderVariables(state({ category: ['image'] }), 10).category,
    ).toEqual(['image'])
    expect(
      buildFolderVariables(state({ category: [] }), 10).category,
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
      const variables = buildFolderVariables(
        state({ sort: { field, direction } }),
        10,
      )
      expect(variables.sort).toBe(sort)
      expect(variables.desc).toBe(desc)
    },
  )
})

describe('buildSearchVariables', () => {
  it('trims the term and carries no folder, since search spans the tree', () => {
    const variables = buildSearchVariables(
      state({ folderId: 'folder-1', search: '  hero  ' }),
      10,
    )
    expect(variables.search).toBe('hero')
    expect(variables).not.toHaveProperty('folderId')
  })
})

describe('isSearchActive', () => {
  it('treats a blank term as browsing, so a stray space is not a search', () => {
    expect(isSearchActive(state({ search: '   ' }))).toBe(false)
    expect(isSearchActive(state({ search: 'hero' }))).toBe(true)
  })
})
