import { expect, test } from 'vitest'

import { fileSystemCache, hasCacheInternals } from './next-internals.js'

test('the installed Next.js still ships the cache handler the CDN handler wraps', () => {
  expect(hasCacheInternals()).toBe(true)
  expect(fileSystemCache().prototype).toHaveProperty('revalidateTag')
})
