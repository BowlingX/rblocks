'use client'

import { useCallback } from 'react'

import { useCreateSymbolFolder } from '#cms/symbol-tree'
import { slugify } from '#editor/create-node'
import {
  CreateFolderFormBase,
  type CreateNodeFormProps,
} from '#editor/sidebar/document-tree'

import { messages } from './create-symbol-folder-form.lang.js'

export interface CreateSymbolFolderResult {
  symbolTreeRowId: string
}

export function CreateSymbolFolderForm({
  parentId,
  onCreated,
  onCancel,
}: CreateNodeFormProps<CreateSymbolFolderResult>) {
  const createFolder = useCreateSymbolFolder()
  const handleCreate = useCallback(
    (input: { name: string; parentId: string | null }) =>
      createFolder({ ...input, slug: slugify(input.name) }),
    [createFolder],
  )

  return (
    <CreateFolderFormBase<CreateSymbolFolderResult>
      parentId={parentId}
      onCreated={onCreated}
      onCancel={onCancel}
      onCreate={handleCreate}
      messages={messages}
    />
  )
}
