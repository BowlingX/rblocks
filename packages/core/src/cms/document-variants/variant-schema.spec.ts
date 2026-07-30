import { createIntl } from 'react-intl'
import { describe, expect, it } from 'vitest'

import { createVariantsArrayDefinition } from './variant-schema.js'

const intl = createIntl({ locale: 'en' })
const schema = createVariantsArrayDefinition(intl).props

describe('variants array schema', () => {
  it('accepts a new variant in any position, including first', () => {
    const result = schema.safeParse({
      variants: [
        { displayName: 'New campaign' },
        { rowId: 'v1', displayName: 'Default' },
      ],
    })
    expect(result.success).toBe(true)
  })

  it('rejects an inverted schedule window on a row', () => {
    const result = schema.safeParse({
      variants: [
        {
          rowId: 'v1',
          displayName: 'Default',
          startAt: '2026-12-24T12:00:00.000Z',
          endAt: '2026-12-01T12:00:00.000Z',
        },
      ],
    })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.path).toEqual(['variants', 0, 'endAt'])
  })
})
