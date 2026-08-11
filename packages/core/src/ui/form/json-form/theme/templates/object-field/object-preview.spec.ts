import { describe, expect, it } from 'vitest'

import { ITEM_ID_KEY } from '#yjs'

import { stringifyPreview } from './object-preview.js'

describe('stringifyPreview', () => {
  it('shows the first string value', () => {
    expect(stringifyPreview({ label: 'Gold', tone: 'warm' })).toBe('Gold')
  })

  it('skips the internal list item id', () => {
    expect(stringifyPreview({ [ITEM_ID_KEY]: 'uuid-1', label: 'Gold' })).toBe(
      'Gold',
    )
  })

  it('returns an empty string when only the internal id is present', () => {
    expect(stringifyPreview({ [ITEM_ID_KEY]: 'uuid-1' })).toBe('')
  })

  it('returns an empty string for non-objects', () => {
    expect(stringifyPreview('Gold')).toBe('')
    expect(stringifyPreview(null)).toBe('')
  })

  it('prefers a string value over an earlier object value', () => {
    expect(stringifyPreview({ icon: { type: 'doc' }, label: 'Home' })).toBe(
      'Home',
    )
  })

  it('skips empty strings when picking the preview value', () => {
    expect(stringifyPreview({ label: '', title: 'Card' })).toBe('Card')
  })

  it('summarizes items without any string value', () => {
    expect(stringifyPreview({ nested: { a: 1 } })).toBe('{…}')
  })

  it('returns an empty string when the only value is empty', () => {
    expect(stringifyPreview({ label: null })).toBe('')
  })
})
