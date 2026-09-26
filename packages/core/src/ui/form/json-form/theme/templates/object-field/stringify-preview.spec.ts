import type { RJSFSchema } from '@rjsf/utils'

import { describe, expect, it } from 'vitest'

import { ITEM_ID_KEY } from '#yjs'

import { stringifyPreview } from './stringify-preview.js'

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

  it('shows the option label of an enum value', () => {
    const schema: RJSFSchema = {
      type: 'object',
      properties: { source: { type: 'string', enum: ['secret', 'url'] } },
    }
    const uiSchema = {
      source: { 'ui:enumNames': ['Client secret', 'Key URL'] },
    }
    expect(stringifyPreview({ source: 'url' }, { schema, uiSchema })).toBe(
      'Key URL',
    )
  })

  describe('schema order', () => {
    const schema = {
      type: 'object',
      properties: {
        displayName: { type: 'string' },
        rowId: { type: 'string' },
      },
    } as const

    it('prefers the first schema property over runtime key order', () => {
      expect(
        stringifyPreview(
          { rowId: 'uuid-1', displayName: 'Summer' },
          { schema },
        ),
      ).toBe('Summer')
    })

    it('falls back to keys missing from the schema', () => {
      expect(stringifyPreview({ extra: 'Only value' }, { schema })).toBe(
        'Only value',
      )
    })

    it('uses runtime order when the schema declares no properties', () => {
      expect(
        stringifyPreview(
          { rowId: 'uuid-1', displayName: 'Summer' },
          { schema: { type: 'object' } },
        ),
      ).toBe('uuid-1')
    })

    it('summarizes items whose only values are objects', () => {
      expect(
        stringifyPreview({ icon: { a: 1 }, title: null }, { schema }),
      ).toBe('{…}')
    })
  })

  describe('previewField', () => {
    it('uses the named field over any earlier value', () => {
      expect(
        stringifyPreview(
          { icon: 'calendar', title: 'Fast delivery' },
          { previewField: 'title' },
        ),
      ).toBe('Fast delivery')
    })

    it.each([
      ['missing', { icon: 'calendar' }],
      ['empty', { icon: 'calendar', title: '' }],
      ['richtext', { icon: 'calendar', title: { type: 'doc' } }],
    ])('falls back when the named field is %s', (_case, data) => {
      expect(stringifyPreview(data, { previewField: 'title' })).toBe('calendar')
    })
  })
})
