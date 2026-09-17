import { describe, expect, it } from 'vitest'

import { field } from './index.js'

describe('field.url', () => {
  it('forwards zod url params', () => {
    const issuer = field.url({ label: 'Issuer' }, { protocol: /^https?$/u })

    expect(issuer.safeParse('http://localhost:5557/dex').success).toBe(true)
    expect(issuer.safeParse('ftp://example.com').success).toBe(false)
  })
})
