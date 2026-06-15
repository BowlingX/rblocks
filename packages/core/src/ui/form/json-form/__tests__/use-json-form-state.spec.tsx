import type { RJSFSchema } from '@rjsf/utils'

import { screen, waitFor } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { JsonForm } from '../json-form.js'
import { useJsonFormState } from '../use-json-form-state.js'
import { renderWithProviders } from './test-utils.js'

const schema: RJSFSchema = {
  type: 'object',
  properties: {
    email: { type: 'string', format: 'email', title: 'Email' },
  },
}

function ResetOnSubmitForm() {
  const { formData, handleChange, reset, formKey } = useJsonFormState({
    email: '',
  })
  return (
    <JsonForm
      key={formKey}
      schema={schema}
      formData={formData}
      onChange={handleChange}
      onSubmit={() => reset()}
    >
      <button type="submit">Send</button>
    </JsonForm>
  )
}

describe('useJsonFormState reset', () => {
  it('clears the value and validation state after a successful submit', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ResetOnSubmitForm />)

    const input = screen.getByLabelText('Email')
    await user.type(input, 'ada@example.com')
    await user.click(screen.getByRole('button', { name: 'Send' }))

    await waitFor(() => {
      expect(screen.getByLabelText('Email')).toHaveValue('')
    })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(document.querySelector('[data-invalid]')).toBeNull()
  })
})
