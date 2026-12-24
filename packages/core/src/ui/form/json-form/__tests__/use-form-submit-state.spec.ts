import { act, renderHook } from '@testing-library/react'
import { expect, test } from 'vitest'

import { fieldErrorSchema } from '../field-error-schema.js'
import { useFormSubmitState } from '../use-form-submit-state.js'

test('drops the errors of the last submission when the next one starts', () => {
  const { result } = renderHook(useFormSubmitState)
  act(() => {
    result.current.setSubmitting(true)
    result.current.setExtraErrors(fieldErrorSchema('Taken', 'name'))
    result.current.setSubmitting(false)
  })
  expect(result.current.extraErrors).toMatchObject({
    name: { __errors: ['Taken'] },
  })

  act(() => result.current.setSubmitting(true))
  expect(result.current.extraErrors).toBeUndefined()
})
