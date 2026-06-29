'use client'

import { useCallback } from 'react'

import { useCreateFolder } from '#cms/document-tree'

import type { CreateNodeFormProps } from './create-node-popover.js'

import { CreateFolderFormBase } from './create-folder-form-base.js'
import { messages } from './create-folder-form.lang.js'

export interface CreateFolderResult {
  documentTreeRowId: string
}

export function CreateFolderForm({
  parentId,
  onCreated,
  onCancel,
}: CreateNodeFormProps<CreateFolderResult>) {
  const createFolder = useCreateFolder()
  const handleCreate = useCallback(
    (input: { name: string; parentId: string | null }) => createFolder(input),
    [createFolder],
  )

  return (
    <CreateFolderFormBase<CreateFolderResult>
      parentId={parentId}
      onCreated={onCreated}
      onCancel={onCancel}
      onCreate={handleCreate}
      messages={messages}
    />
  )
}
