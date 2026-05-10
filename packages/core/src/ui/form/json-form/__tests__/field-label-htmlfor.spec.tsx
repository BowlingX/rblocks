import type { RJSFSchema } from '@rjsf/utils'

import { screen } from '@testing-library/react'
import { expect, test } from 'vitest'

import { renderJsonForm } from './test-utils.js'

// Built-in widgets that render Base UI primitives (Select, Combobox,
// ColorPicker, …) register their control with the Field's
// LabelableContext, which auto-wires `htmlFor` to whatever id the
// underlying primitive ended up rendering with. FieldTemplate must
// not force `htmlFor` to the RJSF field id for these — the primitive
// owns its own id and we'd produce a dangling reference. See
// FieldTemplate's `isCustomControl` branch for the inverse case.
test('select label htmlFor matches the trigger button id', () => {
  const selectSchema: RJSFSchema = {
    type: 'object',
    properties: {
      color: {
        type: 'string',
        title: 'Color',
        enum: ['red', 'green', 'blue'],
      },
    },
  }
  const { container } = renderJsonForm({ schema: selectSchema })

  const label = container.querySelector('label')
  const trigger = screen.getByRole('combobox')

  expect(label).not.toBeNull()
  expect(trigger.id).not.toBe('')
  expect(label?.htmlFor).toBe(trigger.id)
})
