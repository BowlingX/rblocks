import { describe, expect, test } from 'vitest'

import { defaultDocumentMetadata } from './metadata.js'

const context = { slug: '/about', fallbackTitle: 'About' }

describe('defaultDocumentMetadata', () => {
  test('uses the display name when the document has no meta', () => {
    expect(defaultDocumentMetadata(undefined, context)).toEqual({
      title: 'About',
    })
  })

  test('prefers the meta title and adds the description', () => {
    expect(
      defaultDocumentMetadata(
        {
          type: 'page',
          fields: { title: 'Team', description: 'Who we are' },
        } as never,
        context,
      ),
    ).toEqual({ title: 'Team', description: 'Who we are' })
  })

  test('ignores blank strings', () => {
    expect(
      defaultDocumentMetadata(
        { type: 'page', fields: { title: '  ', description: '' } } as never,
        { slug: '/x', fallbackTitle: undefined },
      ),
    ).toEqual({})
  })
})
