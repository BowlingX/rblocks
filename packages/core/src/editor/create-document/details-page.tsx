'use client'

import { type ReactNode, useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'
import type { ErrorSchema } from '@rjsf/utils'

import { type IntlShape, type MessageDescriptor, useIntl } from 'react-intl'

import type { WorkspaceKind } from '#app/routes/editor/workspace-path.js'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { JsonForm } from '#ui/form/json-form'

import {
  buildDetailsDefinition,
  type DetailsFormData,
  type DetailsOptions,
} from './details-schema.js'
import { useSlugInfo } from './slug-check.js'

function useDetailsSchema({ homepage, starts }: DetailsOptions) {
  return useFormSchemaProps(
    useCallback(
      (intl: IntlShape) => buildDetailsDefinition(intl, { homepage, starts }),
      [homepage, starts],
    ),
  )
}

/** What the slug says under its control, keyed for the form. */
function useDetailsInfos(
  tree: WorkspaceKind,
  { parent, slug = '' }: DetailsFormData,
  homepage: boolean,
) {
  const { message, status } = useSlugInfo({
    tree,
    location: parent,
    slug,
    homepage,
  })
  return useMemo(() => ({ slug: { message, status } }), [message, status])
}

interface DetailsPageProps extends DetailsOptions {
  tree: WorkspaceKind
  title: MessageDescriptor
  ariaLabel: MessageDescriptor
  formData: DetailsFormData
  onFormData: (patch: Partial<DetailsFormData>) => void
  extraErrors: ErrorSchema<unknown> | undefined
  onSubmit: () => void
  /** The form's actions. */
  children: ReactNode
}

/** Name, location, slug and start of a new document. */
export function DetailsPage({
  tree,
  title,
  ariaLabel,
  homepage,
  starts,
  formData,
  onFormData,
  extraErrors,
  onSubmit,
  children,
}: DetailsPageProps) {
  const intl = useIntl()
  const { jsonSchema, uiSchema, validator } = useDetailsSchema({
    homepage,
    starts,
  })
  const fieldInfos = useDetailsInfos(tree, formData, homepage)
  const handleChange = useCallback(
    (event: IChangeEvent<DetailsFormData>) => {
      if (event.formData) onFormData(event.formData)
    },
    [onFormData],
  )
  return (
    <JsonForm<DetailsFormData>
      title={intl.formatMessage(title)}
      aria-label={intl.formatMessage(ariaLabel)}
      schema={jsonSchema}
      uiSchema={uiSchema}
      validator={validator}
      formData={formData}
      extraErrors={extraErrors}
      fieldInfos={fieldInfos}
      onChange={handleChange}
      onSubmit={onSubmit}
    >
      {children}
    </JsonForm>
  )
}
