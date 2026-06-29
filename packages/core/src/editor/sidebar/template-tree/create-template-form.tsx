'use client'

import { useCallback, useMemo } from 'react'

import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { useCreateTemplate } from '#cms/template-tree'
import {
  CreateTypedNodeForm,
  type CreateNodeFormProps,
  type CreateTypedNodeValues,
  type DocumentTypeOption,
} from '#editor/sidebar/document-tree'

import { messages } from './create-template-form.lang.js'

export interface CreateTemplateResult {
  templateTreeRowId: string
  documentId: string
  slug: string
}

export function CreateTemplateForm({
  parentId,
  onCreated,
  onCancel,
}: CreateNodeFormProps<CreateTemplateResult>) {
  const { documentTypeRegistry } = useWorkspaceConfig()
  const documentTypes = useMemo<DocumentTypeOption[]>(
    () => Object.values(documentTypeRegistry ?? {}),
    [documentTypeRegistry],
  )
  const createTemplate = useCreateTemplate()

  const handleCreate = useCallback(
    (values: CreateTypedNodeValues) =>
      createTemplate({
        name: values.name,
        slug: values.slug,
        parentId: parentId ?? null,
        type: values.type,
      }),
    [createTemplate, parentId],
  )

  return (
    <CreateTypedNodeForm<CreateTemplateResult>
      onCreated={onCreated}
      onCancel={onCancel}
      documentTypes={documentTypes}
      onCreate={handleCreate}
      messages={messages}
    />
  )
}
