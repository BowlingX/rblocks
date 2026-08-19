import type { IChangeEvent } from '@rjsf/core'
import type { ErrorSchema } from '@rjsf/utils'

import type { ConvertedSchema } from '#ui/form/json-form/json-schema'

import { JsonForm } from '#ui/form/json-form'

import { CreateNodeFormActions } from './create-node-form-actions.js'

interface CreateNodeJsonFormProps<T> {
  title: string
  ariaLabel: string
  schemaProps: ConvertedSchema
  formData: T
  extraErrors?: ErrorSchema<T>
  submitting: boolean
  onChange: (event: IChangeEvent<T>) => void
  onSubmit: (event: IChangeEvent<T>) => unknown
  onCancel?: () => void
}

export function CreateNodeJsonForm<T>({
  title,
  ariaLabel,
  schemaProps,
  formData,
  extraErrors,
  submitting,
  onChange,
  onSubmit,
  onCancel,
}: CreateNodeJsonFormProps<T>) {
  return (
    <JsonForm<T>
      title={title}
      aria-label={ariaLabel}
      schema={schemaProps.jsonSchema}
      uiSchema={schemaProps.uiSchema}
      validator={schemaProps.validator}
      formData={formData}
      extraErrors={extraErrors}
      onChange={onChange}
      onSubmit={onSubmit}
    >
      <CreateNodeFormActions submitting={submitting} onCancel={onCancel} />
    </JsonForm>
  )
}
