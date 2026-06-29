'use client'

import { useCallback, useMemo } from 'react'

import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { useCreateDocument } from '#cms/document-tree'

import type { CreateNodeFormProps } from './create-node-popover.js'

import { messages } from './create-document-form.lang.js'
import { type DocumentTypeOption } from './create-document-schema.js'
import {
  CreateTypedNodeForm,
  type CreateTypedNodeValues,
} from './create-typed-node-form.js'

export interface CreateDocumentResult {
  documentTreeRowId: string
  documentId: string
  slug: string
}

export function CreateDocumentForm({
  parentId,
  onCreated,
  onCancel,
}: CreateNodeFormProps<CreateDocumentResult>) {
  const { documentTypeRegistry } = useWorkspaceConfig()
  const documentTypes = useMemo<DocumentTypeOption[]>(
    () => Object.values(documentTypeRegistry ?? {}),
    [documentTypeRegistry],
  )
  const createDocument = useCreateDocument()

  const handleCreate = useCallback(
    (values: CreateTypedNodeValues) =>
      createDocument({
        name: values.name,
        slug: values.slug,
        parentId: parentId ?? null,
        type: values.type,
      }),
    [createDocument, parentId],
  )

  return (
    <CreateTypedNodeForm<CreateDocumentResult>
      onCreated={onCreated}
      onCancel={onCancel}
      documentTypes={documentTypes}
      onCreate={handleCreate}
      messages={messages}
    />
  )
}
