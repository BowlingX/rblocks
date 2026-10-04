'use client'

import { useCallback, useMemo } from 'react'

import { type MessageDescriptor, useIntl } from 'react-intl'

import {
  CreateNodeJsonForm,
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
  const errorSchema = useNodeErrorSchema(messages, formData.slug)

  const create = useCallback(
    (values: CreateDocumentFormData) =>
      onCreate({
        name: values.name.trim(),
        slug: values.slug ?? '',
        parentId: parentIdOf(values.parent),
        type: requiresType
          ? ((values as { type?: string }).type ?? null)
          : null,
      }),
    [onCreate, requiresType],
  )

  return (
    <CreateNodeJsonForm
      messages={messages}
      schemaProps={schemaProps}
      formData={formData}
      onFormData={applyChange}
      create={create}
      toErrorSchema={errorSchema}
      onCreated={onCreated}
      onCancel={onCancel}
    />
  )
}
