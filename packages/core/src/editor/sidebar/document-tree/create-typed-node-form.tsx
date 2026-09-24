'use client'

import { useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { type MessageDescriptor, useIntl } from 'react-intl'

import {
  CreateNodeJsonForm,
  useCreateNodeForm,
  useNodeErrorSchema,
  useNodeFormData,
} from '#editor/create-node'
import { parentIdOf } from '#editor/tree-location'

import {
  buildCreateDocumentSchemaProps,
  type CreateDocumentFormData,
  type DocumentTypeOption,
} from './create-document-schema.js'
import { CreateLocationScope } from './create-location-scope.js'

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
  parentId: string | null
}

interface CreateTypedNodeFormProps<TResult> {
  tree: 'symbol' | 'template'
  onCreated?: (result: TResult) => void
  onCancel?: () => void
  documentTypes: readonly DocumentTypeOption[]
  onCreate: (values: CreateTypedNodeValues) => Promise<TResult>
  messages: CreateTypedNodeMessages
}

/**
 * Shared "create a named, slugged node" form. With `documentTypes` it also
 * shows a type picker (documents + templates); pass `[]` for type-less nodes
 * (symbols). The caller supplies the create mutation via `onCreate`.
 */
export function CreateTypedNodeForm<TResult>({
  tree,
  ...props
}: CreateTypedNodeFormProps<TResult>) {
  return (
    <CreateLocationScope tree={tree} childNodeType={tree}>
      {(initialParent) => (
        <CreateTypedNodeFormInner {...props} initialParent={initialParent} />
      )}
    </CreateLocationScope>
  )
}

interface CreateTypedNodeFormInnerProps<TResult> extends Omit<
  CreateTypedNodeFormProps<TResult>,
  'tree'
> {
  initialParent: string
}

function CreateTypedNodeFormInner<TResult>({
  onCreated,
  onCancel,
  documentTypes,
  onCreate,
  messages,
  initialParent,
}: CreateTypedNodeFormInnerProps<TResult>) {
  const intl = useIntl()
  const requiresType = documentTypes.length > 0
  const schemaProps = useMemo(
    () => buildCreateDocumentSchemaProps(intl, documentTypes),
    [intl, documentTypes],
  )
  const { formData, applyChange } = useNodeFormData<CreateDocumentFormData>(
    () => ({
      name: '',
      parent: initialParent,
      slug: '',
      ...(requiresType ? { type: documentTypes[0]!.type } : {}),
    }),
  )
  const { extraErrors, submitting, clearExtraErrors, submit } =
    useCreateNodeForm()
  const errorSchema = useNodeErrorSchema(messages, formData.slug)

  const handleChange = useCallback(
    (event: IChangeEvent<CreateDocumentFormData>) => {
      if (event.formData) applyChange(event.formData)
      clearExtraErrors()
    },
    [applyChange, clearExtraErrors],
  )

  const handleSubmit = useCallback(
    (event: IChangeEvent<CreateDocumentFormData>) => {
      const values = event.formData
      if (!values) return
      return submit(
        () =>
          onCreate({
            name: values.name.trim(),
            slug: values.slug ?? '',
            parentId: parentIdOf(values.parent),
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
