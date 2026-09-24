import { describe, expect, test } from 'vitest'

import { documentHref, slugPathOf } from './routing.js'

describe('routing', () => {
  test('maps segments to slug paths with an empty path for the root', () => {
    expect(slugPathOf()).toBe('/')
    expect(slugPathOf([])).toBe('/')
    expect(slugPathOf(['about', 'team'])).toBe('/about/team')
  })

  test('turns link values into hrefs', () => {
    expect(documentHref({ slugPath: '' } as never)).toBe('/')
    expect(documentHref({ slugPath: 'about' } as never)).toBe('/about')
  })
})
