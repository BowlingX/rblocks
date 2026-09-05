import { describe, expect, test } from 'vitest'

import { documentHrefResolver, slugPathOf } from './routing.js'

describe('routing', () => {
  test('maps segments to slug paths with the home slug for the root', () => {
    expect(slugPathOf('index')).toBe('/index')
    expect(slugPathOf('index', [])).toBe('/index')
    expect(slugPathOf('index', ['about', 'team'])).toBe('/about/team')
  })

  test('turns link values into hrefs', () => {
    const href = documentHrefResolver('index')
    expect(href({ slugPath: 'index' } as never)).toBe('/')
    expect(href({ slugPath: 'about' } as never)).toBe('/about')
  })
})
