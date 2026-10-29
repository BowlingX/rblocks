import type { onChangePayload } from '@hocuspocus/server'

import { logger } from '@rblocks/core/logger'
import { expect, test, vi } from 'vitest'

import { TracedHocuspocus } from '#hocuspocus/traced.js'

test('a failing hook Hocuspocus does not await is logged once until it succeeds', async () => {
  using failure = vi.spyOn(logger, 'error').mockImplementation(() => {})
  using _printed = vi.spyOn(console, 'error').mockImplementation(() => {})
  const outcomes = [false, false, true, false]
  const hocuspocus = new TracedHocuspocus({
    extensions: [
      {
        onChange: () =>
          outcomes.shift()
            ? Promise.resolve()
            : Promise.reject(new Error('Redis is down')),
      },
    ],
  })
  const change = () => hocuspocus.hooks('onChange', {} as onChangePayload)

  for (let call = 0; call < 4; call++) await change()

  expect(failure).toHaveBeenCalledTimes(2)
  expect(failure).toHaveBeenCalledWith(
    expect.objectContaining({ component: 'collaboration', hook: 'onChange' }),
    expect.stringContaining('A collaboration hook failed'),
  )
})
