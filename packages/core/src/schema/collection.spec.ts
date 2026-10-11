import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { defineCollection } from './collection.js'
import { field } from './fields/index.js'

describe('defineCollection', () => {
  it('rejects invalid names, reserved keys and a non-text title field', () => {
    const fields = z.object({ title: field.string(), email: field.email() })
    expect(() =>
      defineCollection({ name: 'Blog Posts', fields, titleField: 'title' }),
    ).toThrow('Collection name "Blog Posts" is invalid')
    expect(() =>
      defineCollection({
        name: 'posts',
        fields: z.object({ title: field.string(), $id: field.string() }),
        titleField: 'title',
      }),
    ).toThrow('field names must not start with "$" ($id)')
    expect(() =>
      defineCollection({ name: 'posts', fields, titleField: 'email' }),
    ).toThrow('titleField "email" must name a top-level plain text field')
  })
})
