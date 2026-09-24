'use client'

import { useCreateSymbolFolder } from '#cms/symbol-tree'
import {
  CreateFolderFormBase,
  type CreateNodeFormProps,
} from '#editor/sidebar/document-tree'

import { messages } from './create-symbol-folder-form.lang.js'

export interface CreateSymbolFolderResult {
  symbolTreeRowId: string
}

export function CreateSymbolFolderForm(
  props: CreateNodeFormProps<CreateSymbolFolderResult>,
) {
  const onCreate = useCreateSymbolFolder()
  return (
    <CreateFolderFormBase<CreateSymbolFolderResult>
      {...props}
      tree="symbol"
      onCreate={onCreate}
      messages={messages}
    />
  )
}
