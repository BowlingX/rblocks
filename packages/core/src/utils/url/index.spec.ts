import { describe, expect, it } from 'vitest'

import { withQuery } from './index.js'

describe('withQuery', () => {
  it('replaces a param of the same name', () => {
    expect(withQuery('/a?v=1&x=2', { v: '3' })).toBe('/a?v=3&x=2')
  })

  it('keeps absolute urls absolute', () => {
    expect(withQuery('https://example.com/a?v=1', { v: '2', n: 'x' })).toBe(
      'https://example.com/a?v=2&n=x',
    )
  })
})
