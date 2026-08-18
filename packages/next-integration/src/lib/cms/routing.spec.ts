import type { LinkFieldValue } from '@rblocks/core/fields'

import { describe, expect, it } from 'vitest'

import { HOME_SLUG, hrefOf, linkHref, slugPathFromSegments } from './routing'

function linkTo(slugPath: string): LinkFieldValue {
  return {
    $link: true,
    id: '7d4a2c1e-0000-4000-8000-000000000001',
    slugPath,
  }
}

describe('slugPathFromSegments', () => {
  it('maps the root URL to the homepage slug', () => {
    expect(HOME_SLUG).toBe('index')
    expect(slugPathFromSegments()).toBe('/index')
    expect(slugPathFromSegments([])).toBe('/index')
  })

  it('joins segments into a root-relative slug path', () => {
    expect(slugPathFromSegments(['about'])).toBe('/about')
    expect(slugPathFromSegments(['products', 'widgets'])).toBe(
      '/products/widgets',
    )
  })
})

describe('hrefOf', () => {
  it('falls back to a hash for an unlinked CTA', () => {
    expect(hrefOf(null)).toBe('#')
    expect(hrefOf(linkTo('about'))).toBe('/about')
  })
})

describe('linkHref', () => {
  it('builds a root-relative href from the slug path', () => {
    expect(linkHref(linkTo('products/widgets'))).toBe('/products/widgets')
  })

  it('maps the homepage slug back to the root URL', () => {
    expect(linkHref(linkTo('index'))).toBe('/')
  })

  it('returns null for empty values', () => {
    expect(linkHref(null)).toBeNull()
    expect(linkHref()).toBeNull()
  })
})
