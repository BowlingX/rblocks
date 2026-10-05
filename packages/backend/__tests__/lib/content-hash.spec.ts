import { expect, it } from 'vitest'

import { contentHash } from '#lib/content-hash.js'

it('keeps the content hash stored for existing documents', () => {
  const sample = {
    b: [2, { z: 1, a: null, ä: 'x', Z: 'y' }],
    a: { d: 'x', c: true, __id: 'kept' },
  }

  expect(contentHash(sample)).toBe(
    'a337c1b8bb28b36488dcec02e401e190a1f45e5d8c1b73f5eed583d1dd78ecd5',
  )
})
