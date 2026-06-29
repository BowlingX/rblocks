'use client'

import { useCallback } from 'react'

import { useCreateTemplateFolder } from '#cms/template-tree'
import { slugify } from '#editor/create-node'
import {
  CreateFolderFormBase,
  type CreateNodeFormProps,
} from '#editor/sidebar/document-tree'

import { messages } from './create-template-folder-form.lang.js'

export interface CreateTemplateFolderResult {
  templateTreeRowId: string
}

export function CreateTemplateFolderForm({
  parentId,
  onCreated,
  onCancel,
}: CreateNodeFormProps<CreateTemplateFolderResult>) {
  const createFolder = useCreateTemplateFolder()
  const handleCreate = useCallback(
    (input: { name: string; parentId: string | null }) =>
      createFolder({ ...input, slug: slugify(input.name) }),
    [createFolder],
  )

  return (
    <CreateFolderFormBase<CreateTemplateFolderResult>
      parentId={parentId}
      onCreated={onCreated}
      onCancel={onCancel}
      onCreate={handleCreate}
      messages={messages}
    />
  )
}
