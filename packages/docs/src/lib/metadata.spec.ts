import { describe, expect, it } from 'vitest'

import { fieldPageTitle } from './metadata'

describe('fieldPageTitle', () => {
  it.each([
    ['array', 'Array field'],
    ['collectionPick', 'Collection pick field'],
    ['discriminatedUnion', 'Discriminated union field'],
  ])('names the page of %s "%s"', (name, title) => {
    expect(fieldPageTitle(name)).toBe(title)
  })
})
