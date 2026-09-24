import type { LinkFieldValue } from '@rblocks/core/fields'

import { describe, expect, it } from 'vitest'

import { hrefOf, linkHref } from './routing'

function linkTo(slugPath: string): LinkFieldValue {
  return {
    $link: true,
    id: '7d4a2c1e-0000-4000-8000-000000000001',
    slugPath,
  }
}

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

  it('maps the empty homepage slug path to the root URL', () => {
    expect(linkHref(linkTo(''))).toBe('/')
  })

  it('returns null for empty values', () => {
    expect(linkHref(null)).toBeNull()
    expect(linkHref()).toBeNull()
  })
})
