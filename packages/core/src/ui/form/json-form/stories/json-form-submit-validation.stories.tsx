import { useCallback, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { ErrorSchemaBuilder, type ErrorSchema } from '@rjsf/utils'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { defineComponent, field } from '#schema'
import { Button } from '#ui/button'
import { withFormDialog } from '#ui/form/form-dialog/form-dialog.story-fixtures.jsx'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'
import { Panel } from '#ui/panel'

import { JsonForm } from '../json-form.js'

const singleFieldSchema = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'singleField',
    props: field.object({
      title: field.string({ label: 'Title' }).min(3),
    }),
  }),
)

async function expectErrorList(errorsTrigger: HTMLElement, message: RegExp) {
  await userEvent.click(errorsTrigger)
  await waitFor(() => {
    const popoverList = document.body.querySelector(
      '[aria-label="Form errors"]',
    )
    expect(popoverList).toBeTruthy()
    expect(popoverList!.textContent ?? '').toMatch(message)
  })
}

const meta = preview.meta({
  title: 'UI/Form/JSONForm/SubmitValidation',
  component: JsonForm,
  parameters: { layout: 'padded' },
  decorators: [withFormDialog],
})

/**
 * Pinned regression for the "validation must surface on submit, not only after
 * touching a field" bug.
 *
 * Pre-filled with an invalid value ("A", fails `min(3)`). After clicking Save:
 *
 * 1. `onSubmit` is NOT called (validation blocks it).
 * 2. Focus moves to the first invalid field so the user can correct it.
 * 3. The form-level errors-popover trigger appears in the panel header.
 * 4. The inline per-field error indicator renders next to the input.
 * 5. Clicking the trigger opens the error list with the actual message.
 */
export const SubmitValidatesAndFocuses = meta.story({
  args: {
    title: 'Submit validation',
    schema: singleFieldSchema.jsonSchema,
    uiSchema: singleFieldSchema.uiSchema,
    validator: singleFieldSchema.validator,
    // Pre-fill with an invalid value so `liveValidate` produces errors before
    // any user interaction; isolates the test from RJSF's submit-side
    // validation timing.
    formData: { title: 'A' },
    onSubmit: fn(),
    children: (
      <Panel.Footer>
        <Button type="submit" variant="primary" size="sm">
          Save
        </Button>
      </Panel.Footer>
    ),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement.ownerDocument.body)
    const titleInput = canvas.getByRole('textbox', { name: 'Title' })

    expect(args.onSubmit).not.toHaveBeenCalled()

    const submit = canvas.getByRole('button', { name: 'Save' })
    await userEvent.click(submit)

    // 1. onSubmit must NOT fire while the form is invalid.
    await waitFor(() => expect(args.onSubmit).not.toHaveBeenCalled())

    // 2. The first invalid field gains focus on submit.
    await waitFor(() => expect(titleInput).toHaveFocus())

    // 3. The form-level errors-popover trigger appears in the panel header.
    const errorsTrigger = await waitFor(() =>
      canvas.getByRole('button', { name: /errors/iu }),
    )
    expect(errorsTrigger).toBeInTheDocument()

    // 4. Per-field inline error indicator is rendered (the actual message is
    //    inside a tooltip surfaced on hover).
    await waitFor(() =>
      expect(
        canvas.getByRole('button', { name: 'Error message' }),
      ).toBeInTheDocument(),
    )

    // 5. Clicking the panel-header trigger opens the full error list.
    await expectErrorList(errorsTrigger, /too small|min/iu)
  },
})

function ServerErrorForm() {
  const [formData, setFormData] = useState({ title: 'Valid title' })
  const [extraErrors, setExtraErrors] = useState<ErrorSchema>()

  const handleChange = useCallback((event: IChangeEvent) => {
    setFormData(event.formData)
    setExtraErrors(undefined)
  }, [])

  const handleSubmit = useCallback(() => {
    setExtraErrors(
      new ErrorSchemaBuilder().addErrors(
        'Server rejected this title (reserved).',
        'title',
      ).ErrorSchema,
    )
  }, [])

  return (
    <JsonForm
      title="Server error focus"
      schema={singleFieldSchema.jsonSchema}
      uiSchema={singleFieldSchema.uiSchema}
      validator={singleFieldSchema.validator}
      formData={formData}
      extraErrors={extraErrors}
      onChange={handleChange}
      onSubmit={handleSubmit}
    >
      <Panel.Footer>
        <Button type="submit" variant="primary" size="sm">
          Save
        </Button>
      </Panel.Footer>
    </JsonForm>
  )
}

/**
 * Regression for server-side errors injected via `extraErrors` after a
 * successful submit. RJSF only runs `focusOnFirstError` during its own submit
 * validation, so an async error surfaced afterwards never moved focus on its
 * own — `JsonForm` adds that focus. Submitting a valid value injects an
 * `extraErrors` entry on `title`; focus must move to that field.
 */
export const ExtraErrorsFocusField = meta.story({
  render: () => <ServerErrorForm />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.ownerDocument.body)
    const titleInput = canvas.getByRole('textbox', { name: 'Title' })
    const submit = canvas.getByRole('button', { name: 'Save' })

    submit.focus()
    expect(titleInput).not.toHaveFocus()

    await userEvent.click(submit)

    await waitFor(() => expect(titleInput).toHaveFocus())
  },
})

/** Injected `extraErrors` surface in the error summary, which a form with a submit button shows only after the first submit attempt. They leave submitting to the server, which may accept the same values by then. */
export const ExtraErrorsRendered = meta.story({
  args: {
    title: 'Extra errors',
    schema: singleFieldSchema.jsonSchema,
    uiSchema: singleFieldSchema.uiSchema,
    validator: singleFieldSchema.validator,
    formData: { title: 'Looks fine' },
    extraErrors: {
      title: { __errors: ['Server rejected this title (reserved).'] },
    },
    onSubmit: fn(),
    children: (
      <Panel.Footer>
        <Button type="submit" variant="primary" size="sm">
          Save
        </Button>
      </Panel.Footer>
    ),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement.ownerDocument.body)

    await canvas.findByRole('textbox', { name: 'Title' })
    expect(canvas.queryByRole('button', { name: /errors/iu })).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }))
    const errorsTrigger = await canvas.findByRole('button', {
      name: /errors/iu,
    })
    await expectErrorList(errorsTrigger, /reserved/u)
    await expect(args.onSubmit).toHaveBeenCalledOnce()
  },
})
