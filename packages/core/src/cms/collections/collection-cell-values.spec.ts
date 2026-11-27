import { createIntl } from 'react-intl'
import { describe, expect, it } from 'vitest'

import { linkMarker } from '#fields/link/helpers.js'
import { itemReference } from '#fields/reference/helpers.js'

import type { CollectionField } from './collection-fields.js'
import type { CollectionRow } from './collection-row.js'

import { formatField, referenceLabel } from './collection-cell-values.js'

const intl = createIntl({ locale: 'en' })

const fieldOf = (kind: CollectionField['kind']): CollectionField => ({
  key: 'value',
  label: 'Value',
  kind,
  multiple: false,
  indexed: false,
  sortable: false,
})

const rowOf = (value: unknown, nodes: unknown[] = []) =>
  ({
    draftData: { value },
    references: { nodes },
  }) as unknown as CollectionRow

describe('formatField', () => {
  it('leaves empty values and unchecked booleans blank', () => {
    for (const value of [undefined, null, '']) {
      expect(formatField(intl, fieldOf('text'), value)).toBeNull()
    }
    expect(formatField(intl, fieldOf('boolean'), false)).toBeNull()
  })

  it('formats numbers and checked booleans, and prints other values', () => {
    expect(formatField(intl, fieldOf('number'), 1234.5)).toBe('1,234.5')
    expect(formatField(intl, fieldOf('boolean'), true)).toBe('Yes')
    expect(formatField(intl, fieldOf('text'), 'Islands')).toBe('Islands')
  })
})

describe('referenceLabel', () => {
  it('lists referenced items by title, marking deleted and untitled ones', () => {
    const row = rowOf(
      [
        itemReference('posts', 'islands'),
        itemReference('posts', 'gone'),
        itemReference('posts', 'blank'),
      ],
      [
        { item: { rowId: 'islands', draftTitle: 'Islands', deletedAt: null } },
        {
          item: { rowId: 'gone', draftTitle: 'Gone', deletedAt: '2026-01-01' },
        },
        { item: { rowId: 'blank', draftTitle: null, deletedAt: null } },
      ],
    )
    expect(referenceLabel(intl, fieldOf('item'), row)).toBe(
      'Islands, Missing item, Untitled',
    )
  })

  it('shows a linked page’s current path, or the stored one when unread', () => {
    const row = rowOf(
      [linkMarker('moved', 'old/path'), linkMarker('unread', 'kept/path')],
      [
        {
          document: {
            rowId: 'moved',
            location: {
              documentId: 'moved',
              tree: 'page',
              slugPath: 'new/path',
            },
          },
        },
      ],
    )
    expect(referenceLabel(intl, fieldOf('link'), row)).toBe(
      'new/path, kept/path',
    )
  })

  it('is null without references', () => {
    expect(referenceLabel(intl, fieldOf('item'), rowOf(null))).toBeNull()
  })
})
