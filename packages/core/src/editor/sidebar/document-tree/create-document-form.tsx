'use client'

import { useCallback, useMemo, useRef, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { ErrorSchemaBuilder } from '@rjsf/utils'
import { useIntl } from 'react-intl'

import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { SlugConflictError, useCreateDocument } from '#cms/document-tree'
import {
  CreateNodeJsonForm,
  slugify,
  useCreateNodeForm,
} from '#editor/create-node'

import { messages } from './create-document-form.lang.js'
import {
  type CreateDocumentFormData,
  type DocumentTypeOption,
  buildCreateDocumentSchemaProps,
} from './create-document-schema.js'

export interface CreateDocumentResult {
  documentTreeRowId: string
  documentId: string
  slug: string
}

export interface CreateDocumentFormProps {
  parentId?: string | null
  onCreated?: (result: CreateDocumentResult) => void
  onCancel?: () => void
}

export function CreateDocumentForm({
  parentId,
  onCreated,
  onCancel,
}: CreateDocumentFormProps) {
  const intl = useIntl()
  const { documentTypeRegistry } = useWorkspaceConfig()
  const documentTypes = useMemo<DocumentTypeOption[]>(
    () => Object.values(documentTypeRegistry ?? {}),
    [documentTypeRegistry],
  )
  const requiresType = documentTypes.length > 0

  const schemaProps = useMemo(
    () => buildCreateDocumentSchemaProps(intl, documentTypes),
    [intl, documentTypes],
  )

  const documentErrorSchema = useCallback(
    (error: unknown) => {
      const builder = new ErrorSchemaBuilder<CreateDocumentFormData>()
      if (error instanceof SlugConflictError) {
        return builder.addErrors(
          intl.formatMessage(messages.slugConflict, { slug: error.slug }),
          'slug',
        ).ErrorSchema
      }
      return builder.addErrors(
        intl.formatMessage(messages.createFailed),
        'name',
      ).ErrorSchema
    },
    [intl],
  )

  const [formData, setFormData] = useState<CreateDocumentFormData>(() => ({
    name: '',
    slug: '',
    ...(requiresType ? { type: documentTypes[0]!.type } : {}),
  }))
  const { extraErrors, submitting, clearExtraErrors, submit } =
    useCreateNodeForm()
  const slugOverriddenRef = useRef(false)
  const createDocument = useCreateDocument()

  const handleChange = useCallback(
    (event: IChangeEvent<CreateDocumentFormData>) => {
      setFormData((prev) => {
        const next = {
          ...prev,
          ...event.formData,
        }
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
          createDocument({
            name: values.name.trim(),
            slug: values.slug,
            parentId: parentId ?? null,
            type: requiresType
              ? ((values as { type?: string }).type ?? null)
              : null,
          }),
        onCreated,
        documentErrorSchema,
      )
    },
    [
      createDocument,
      documentErrorSchema,
      onCreated,
      parentId,
      requiresType,
      submit,
    ],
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
