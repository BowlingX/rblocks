import { describe, expect, it } from 'vitest'

import { asset } from '#fields'
import { field } from '#schema'
import { createFormSchemaProps } from '#ui/form/json-form/json-schema'

import { renderJsonForm } from './test-utils.js'

function labelsFor(shape: Parameters<typeof field.object>[0]) {
  const { jsonSchema, uiSchema } = createFormSchemaProps(field.object(shape))
  const { container } = renderJsonForm({ schema: jsonSchema, uiSchema })
  return [...container.querySelectorAll('label')].map((el) => el.textContent)
}

describe('asset control in a json form', () => {
  // If the value schema ever emits a `oneOf`, RJSF renders its interior as
  // extra fields behind the widget — a second picker inside the first.
  it('renders exactly one field per asset prop', () => {
    expect(labelsFor({ image: asset({ label: 'Background image' }) })).toEqual([
      'Background image',
    ])
  })

  it('renders one field for a list prop too', () => {
    expect(
      labelsFor({ gallery: asset({ multiple: true, label: 'Gallery' }) }),
    ).toEqual(['Gallery'])
  })

  it('keeps two asset props apart, sharing one definition', () => {
    expect(
      labelsFor({
        image: asset({ label: 'Background image' }),
        gallery: asset({ multiple: true, label: 'Gallery' }),
      }),
    ).toEqual(['Background image', 'Gallery'])
  })
})
