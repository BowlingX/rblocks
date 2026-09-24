'use client'

import { useCreateFolder } from '#cms/document-tree'

import type { CreateNodeFormProps } from './create-node-popover.js'

import { CreateFolderFormBase } from './create-folder-form-base.js'
import { messages } from './create-folder-form.lang.js'

export interface CreateFolderResult {
  documentTreeRowId: string
}

export function CreateFolderForm(
  props: CreateNodeFormProps<CreateFolderResult>,
) {
  const onCreate = useCreateFolder()
  return (
    <CreateFolderFormBase<CreateFolderResult>
      {...props}
      tree="document"
      onCreate={onCreate}
      messages={messages}
    />
  )
}
