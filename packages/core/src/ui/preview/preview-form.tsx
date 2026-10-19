'use client'

import { useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'
import type * as z from 'zod'

import { defineComponent, field } from '#schema'
import { JsonForm } from '#ui/form/json-form'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'

const FORM_CONTEXT = { floatingSelects: true }

/** The side-aligned settings form shared by both preview surfaces. */
export function PreviewForm<T>({
  fields,
  formData,
  onChange,
}: {
  fields: z.ZodRawShape & { selection: z.ZodType }
  formData: T
  onChange: (event: IChangeEvent<T>) => void
}) {
  const form = useMemo(
    () =>
      componentSchemaToFormSchemaProps(
        defineComponent({ type: 'preview', props: field.object(fields) }),
      ),
    [fields],
  )
  return (
    <JsonForm
      schema={form.jsonSchema}
      uiSchema={form.uiSchema}
      validator={form.validator}
      formContext={FORM_CONTEXT}
      formData={formData}
      onChange={onChange}
      plain
      tagName="div"
    >
      <span />
    </JsonForm>
  )
}
