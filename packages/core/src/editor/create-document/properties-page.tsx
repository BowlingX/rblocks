'use client'

import type { ReactNode } from 'react'

import type { ErrorSchema } from '@rjsf/utils'

import type { ConvertedSchema } from '#ui/form/json-form/json-schema'

import { FormCustomControls } from '#editor/sidebar/form-custom-controls.jsx'
import { JsonForm, useFormValues } from '#ui/form/json-form'
import { PopoverStackBack } from '#ui/popover-stack'

import type { PropertyValues } from './use-start-properties.js'

interface PropertiesPageProps {
  title: string
  form: ConvertedSchema
  values: PropertyValues
  onValues: (values: PropertyValues) => void
  extraErrors: ErrorSchema<unknown> | undefined
  onSubmit: () => void
  children: ReactNode
}

export function PropertiesPage({
  title,
  form,
  values,
  onValues,
  extraErrors,
  onSubmit,
  children,
}: PropertiesPageProps) {
  const handleChange = useFormValues(onValues)
  return (
    <FormCustomControls>
      <JsonForm<PropertyValues>
        title={title}
        aria-label={title}
        titlePrefix={<PopoverStackBack />}
        schema={form.jsonSchema}
        uiSchema={form.uiSchema}
        validator={form.validator}
        formData={values}
        extraErrors={extraErrors}
        onChange={handleChange}
        onSubmit={onSubmit}
      >
        {children}
      </JsonForm>
    </FormCustomControls>
  )
}
