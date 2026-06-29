'use client'

import { useCallback, useMemo, useRef, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { type MessageDescriptor, useIntl } from 'react-intl'

import { hasGraphQLErrorCode, SlugConflictError } from '#cms/tree-core'
import {
  CreateNodeJsonForm,
  slugify,
  useCreateNodeForm,
} from '#editor/create-node'
import { ErrorCode } from '#errors'
import { fieldErrorSchema } from '#ui/form/json-form'

import {
  buildCreateDocumentSchemaProps,
  type CreateDocumentFormData,
  type DocumentTypeOption,
} from './create-document-schema.js'

export interface CreateTypedNodeMessages {
  title: MessageDescriptor
  ariaLabel: MessageDescriptor
  slugConflict: MessageDescriptor
  createFailed: MessageDescriptor
}

export interface CreateTypedNodeValues {
  name: string
  slug: string
  type: string | null
}

interface CreateTypedNodeFormProps<TResult> {
  onCreated?: (result: TResult) => void
  onCancel?: () => void
  documentTypes: readonly DocumentTypeOption[]
  onCreate: (values: CreateTypedNodeValues) => Promise<TResult>
  messages: CreateTypedNodeMessages
}

function isSlugConflict(error: unknown) {
  return (
    error instanceof SlugConflictError ||
    hasGraphQLErrorCode(error, ErrorCode.SlugConflict)
  )
}

/**
 * Shared "create a named, slugged node" form. With `documentTypes` it also
 * shows a type picker (documents + templates); pass `[]` for type-less nodes
 * (symbols). The caller supplies the create mutation via `onCreate`.
 */
export function CreateTypedNodeForm<TResult>({
  onCreated,
  onCancel,
  documentTypes,
  onCreate,
  messages,
}: CreateTypedNodeFormProps<TResult>) {
  const intl = useIntl()
  const requiresType = documentTypes.length > 0
  const schemaProps = useMemo(
    () => buildCreateDocumentSchemaProps(intl, documentTypes),
    [intl, documentTypes],
  )
  const [formData, setFormData] = useState<CreateDocumentFormData>(() => ({
    name: '',
    slug: '',
    ...(requiresType ? { type: documentTypes[0]!.type } : {}),
  }))
  const { extraErrors, submitting, clearExtraErrors, submit } =
    useCreateNodeForm()
  const slugOverriddenRef = useRef(false)

  const errorSchema = useCallback(
    (error: unknown) => {
      if (isSlugConflict(error)) {
        return fieldErrorSchema(
          intl.formatMessage(messages.slugConflict, { slug: formData.slug }),
          'slug',
        )
      }
      return fieldErrorSchema(intl.formatMessage(messages.createFailed), 'name')
    },
    [intl, messages, formData.slug],
  )

  const handleChange = useCallback(
    (event: IChangeEvent<CreateDocumentFormData>) => {
      setFormData((prev) => {
        const next = { ...prev, ...event.formData }
        if (next.slug !== prev.slug && next.slug !== slugify(prev.name)) {
          slugOverriddenRef.current = true
        }
        if (!slugOverriddenRef.current) {
          next.slug = slugify(next.name)
        }
        return next
      })
      clearExtraErrors()
    },
    [clearExtraErrors],
  )

  const handleSubmit = useCallback(
    (event: IChangeEvent<CreateDocumentFormData>) => {
      const values = event.formData
      if (!values) return
      return submit(
        () =>
          onCreate({
            name: values.name.trim(),
            slug: values.slug,
            type: requiresType
              ? ((values as { type?: string }).type ?? null)
              : null,
          }),
        onCreated,
        errorSchema,
      )
    },
    [onCreate, errorSchema, onCreated, requiresType, submit],
  )

  return (
    <CreateNodeJsonForm<CreateDocumentFormData>
      title={intl.formatMessage(messages.title)}
      ariaLabel={intl.formatMessage(messages.ariaLabel)}
      schemaProps={schemaProps}
      formData={formData}
      extraErrors={extraErrors}
      submitting={submitting}
      onChange={handleChange}
      onSubmit={handleSubmit}
      onCancel={onCancel}
    />
  )
}
