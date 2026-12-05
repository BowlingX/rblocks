import { describe, expect, it } from 'vitest'

import { getFieldMeta } from '../field-meta.js'
import { literalValues } from '../unwrap.js'
import { field } from './index.js'

describe('field.enum', () => {
  it('names its values in the order the schema lists them, numbers first', () => {
    const schema = field.enum({
      options: [
        { value: '10', label: 'Ten', description: 'Two digits' },
        { value: 'b', label: 'B' },
        { value: '2', label: 'Two' },
      ],
    })
    expect(literalValues(schema)).toEqual(['2', '10', 'b'])
    expect(getFieldMeta(schema)).toMatchObject({
      enumNames: ['Two', 'Ten', 'B'],
      enumDescriptions: [undefined, 'Two digits', undefined],
    })
  })
})

describe('field.richtext', () => {
  it('stores only a document root', () => {
    const schema = field.richtext()
    expect(schema.safeParse({ type: 'doc', content: [] }).success).toBe(true)
    expect(schema.safeParse({ type: 'paragraph' }).success).toBe(false)
  })
})
