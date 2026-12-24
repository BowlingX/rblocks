'use client'

import { type ReactNode, useCallback } from 'react'

import type { IChangeEvent } from '@rjsf/core'
import type { ErrorSchema } from '@rjsf/utils'

import type { ConvertedSchema } from '#ui/form/json-form/json-schema'

import { FormCustomControls } from '#editor/sidebar/form-custom-controls.jsx'
import { JsonForm } from '#ui/form/json-form'
import { PopoverStackBack } from '#ui/popover-stack'

import type { PropertyValues } from './use-start-properties.js'

interface PropertiesPageProps {
  title: string
  form: ConvertedSchema
  values: PropertyValues
  onValues: (values: PropertyValues) => void
  submitting: boolean
  extraErrors: ErrorSchema<unknown> | undefined
  onSubmit: () => void
  /** The form's actions. */
  children: ReactNode
}

/** The properties of the type a new document starts from. */
export function PropertiesPage({
  title,
  form,
  values,
  onValues,
  submitting,
  extraErrors,
  onSubmit,
  children,
}: PropertiesPageProps) {
  const handleChange = useCallback(
    (event: IChangeEvent<PropertyValues>) => {
      if (event.formData) onValues(event.formData)
    },
    [onValues],
  )
  return (
    <FormCustomControls>
      <JsonForm<PropertyValues>
        title={title}
        aria-label={title}
        titlePrefix={<PopoverStackBack disabled={submitting} />}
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
