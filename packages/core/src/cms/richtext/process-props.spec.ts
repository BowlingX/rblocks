import { expect, it } from 'vitest'

import { field } from '#schema'

import { processPropsForRender } from './process-props.js'
import { renderStaticRichText } from './schema-meta.js'

it('renders nothing for a rich-text value whose root is not a document', () => {
  const schema = field.object({ text: field.richtext(), label: field.string() })
  const props = {
    text: { type: 'paragraph', content: [{ type: 'text', text: 'raw' }] },
    label: 'kept',
  }
  expect(
    processPropsForRender(props, schema, '', renderStaticRichText),
  ).toEqual({ text: null, label: 'kept' })
})
