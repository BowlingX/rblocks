import { useCallback } from 'react'

import type { IChangeEvent } from '@rjsf/core'
import type { ErrorSchema } from '@rjsf/utils'

import { type MessageDescriptor, useIntl } from 'react-intl'

import type { ConvertedSchema } from '#ui/form/json-form/json-schema'

import { JsonForm } from '#ui/form/json-form'

import { CreateNodeFormActions } from './create-node-form-actions.js'
import { useCreateNodeForm } from './use-create-node-form.js'

interface CreateNodeJsonFormProps<T, TResult> {
  messages: { title: MessageDescriptor; ariaLabel: MessageDescriptor }
  schemaProps: ConvertedSchema
  formData: T
  onFormData: (formData: T) => void
  create: (formData: T) => Promise<TResult>
  toErrorSchema: (error: unknown) => ErrorSchema<unknown>
  onCreated?: (result: TResult) => void
  onCancel?: () => void
}

/** Create form shell: submits through `create`, maps failures with `toErrorSchema` and reports the result to `onCreated`. */
export function CreateNodeJsonForm<T, TResult>({
  messages,
  schemaProps,
  formData,
  onFormData,
  create,
  toErrorSchema,
  onCreated,
  onCancel,
}: CreateNodeJsonFormProps<T, TResult>) {
  const intl = useIntl()
  const { extraErrors, submitting, clearExtraErrors, submit } =
    useCreateNodeForm()

  const handleChange = useCallback(
    (event: IChangeEvent<T>) => {
      if (event.formData) onFormData(event.formData)
      clearExtraErrors()
    },
    [onFormData, clearExtraErrors],
  )

  const handleSubmit = useCallback(
    (event: IChangeEvent<T>) => {
      const values = event.formData
      if (!values) return
      return submit(() => create(values), onCreated, toErrorSchema)
    },
    [create, onCreated, toErrorSchema, submit],
  )

  return (
    <JsonForm<T>
      title={intl.formatMessage(messages.title)}
      aria-label={intl.formatMessage(messages.ariaLabel)}
      schema={schemaProps.jsonSchema}
      uiSchema={schemaProps.uiSchema}
      validator={schemaProps.validator}
      formData={formData}
      extraErrors={extraErrors}
      onChange={handleChange}
      onSubmit={handleSubmit}
    >
      <CreateNodeFormActions submitting={submitting} onCancel={onCancel} />
    </JsonForm>
  )
}
