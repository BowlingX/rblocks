import { APIError } from '@anthropic-ai/sdk'
import { expect, test } from 'vitest'

import { isPermanentClassificationError } from '#lib/assets/classification/index.js'

test.each([
  [400, true],
  [409, false],
])('treats HTTP %i as permanent: %s', (status, permanent) => {
  const error = new APIError(status, undefined, 'failed', new Headers())
  expect(isPermanentClassificationError(error)).toBe(permanent)
})
