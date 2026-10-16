import { describe, expect, it } from 'vitest'

import {
  composeHref,
  isAllowedHref,
  linkMarkAttrsSchema,
  linkRel,
} from './link-mark-schema.js'

const UUID = crypto.randomUUID()

describe('isAllowedHref', () => {
  it.each([
    'https://example.com',
    'http://example.com/a?b=1',
    'mailto:hi@example.com',
    'tel:+49123',
    '/legal/imprint',
    '/',
  ])('accepts %s', (href) => {
    expect(isAllowedHref(href)).toBe(true)
  })

  it.each([
    'javascript:alert(1)',
    'data:text/html;base64,x',
    '//evil.example.com',
    'example.com',
    'https://',
  ])('rejects %s', (href) => {
    expect(isAllowedHref(href)).toBe(false)
  })
})

describe('composeHref', () => {
  it('appends the query and anchor, tolerating authored prefixes', () => {
    expect(composeHref('/a', 'x=1', 'top')).toBe('/a?x=1#top')
    expect(composeHref('/a', '?x=1', '#top')).toBe('/a?x=1#top')
  })

  it('joins onto a base that already carries a query', () => {
    expect(composeHref('/a?b=1', 'x=1')).toBe('/a?b=1&x=1')
  })

  it('keeps the query before a fragment the base already carries', () => {
    expect(composeHref('/a#old', 'x=1')).toBe('/a?x=1#old')
    expect(composeHref('/a?b=1#old', 'x=1', 'new')).toBe('/a?b=1&x=1#new')
  })

  it('leaves the base alone when both are empty', () => {
    expect(composeHref('/a', null, null)).toBe('/a')
    expect(composeHref('/a', '  ', '')).toBe('/a')
  })
})

describe('linkRel', () => {
  it('protects only new-tab links', () => {
    expect(linkRel('_blank')).toBe('noopener noreferrer')
    expect(linkRel('_self')).toBeUndefined()
  })
})

describe('linkMarkAttrsSchema', () => {
  it('defaults target and accepts each kind', () => {
    const document = linkMarkAttrsSchema.parse({
      kind: 'document',
      document: { $link: true, id: UUID, slugPath: 'a/b' },
    })
    expect(document.target).toBe('_self')

    expect(
      linkMarkAttrsSchema.safeParse({
        kind: 'asset',
        asset: { $asset: true, id: UUID, kind: 'image' },
        download: true,
      }).success,
    ).toBe(true)
  })

  it('refuses an unsafe external href', () => {
    expect(
      linkMarkAttrsSchema.safeParse({
        kind: 'external',
        href: 'javascript:alert(1)',
      }).success,
    ).toBe(false)
  })

  it('refuses a branch carrying the wrong reference', () => {
    expect(
      linkMarkAttrsSchema.safeParse({ kind: 'document', href: '/a' }).success,
    ).toBe(false)
  })
})
