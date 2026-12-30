import { createIntl } from 'react-intl'
import { describe, expect, it } from 'vitest'

import { blockItemGroups, findBlockItems } from './block-items.js'

const intl = createIntl({ locale: 'en', onError: () => {} })
const groupsOf = (field: Parameters<typeof blockItemGroups>[0]) =>
  blockItemGroups(field, intl)
const all = groupsOf({ assets: {}, tables: {} })
const found = (query: string) =>
  findBlockItems(all, query).map(({ kind }) => kind)

describe('blockItemGroups', () => {
  it('has text before the table, and media in a group of its own', () => {
    expect(
      all.map(({ id, items }) => [id, items.map(({ label }) => label)]),
    ).toEqual([
      [
        'basic',
        [
          'Text',
          'Heading 1',
          'Heading 2',
          'Heading 3',
          'Bulleted list',
          'Numbered list',
          'Quote',
          'Code block',
          'Table',
        ],
      ],
      ['media', ['Image', 'Video']],
    ])
  })

  it('leaves out what the field does not take', () => {
    const [basic, ...others] = groupsOf({
      features: ['bulletList', 'orderedList', 'blockquote'],
    })
    expect(others).toEqual([])
    expect(basic?.items.map(({ kind }) => kind)).toEqual([
      'paragraph',
      'bulletList',
      'orderedList',
      'blockquote',
    ])
    expect(groupsOf({ singleBlock: { tag: 'heading' } })).toEqual([])
  })
})

describe('findBlockItems', () => {
  it('puts a label that starts with the query before one that has it, and keywords last', () => {
    expect(found('T')).toEqual([
      'paragraph',
      'table',
      'bulletList',
      'orderedList',
      'blockquote',
      'heading1',
      'heading2',
      'heading3',
      'codeBlock',
      'image',
    ])
  })

  it('finds by keyword and nothing for an unknown word', () => {
    expect(found('h2')).toEqual(['heading2'])
    expect(found('photo')).toEqual(['image'])
    expect(found('zzz')).toEqual([])
  })
})
