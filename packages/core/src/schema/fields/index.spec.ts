import { describe, expect, it } from 'vitest'

import { field } from './index.js'

describe('field.richtext', () => {
  it('stores only a document root', () => {
    const schema = field.richtext()
    expect(schema.safeParse({ type: 'doc', content: [] }).success).toBe(true)
    expect(schema.safeParse({ type: 'paragraph' }).success).toBe(false)
  })
})
