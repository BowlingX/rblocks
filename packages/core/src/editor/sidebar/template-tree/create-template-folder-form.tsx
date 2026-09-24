'use client'

import { useCreateTemplateFolder } from '#cms/template-tree'
import {
  CreateFolderFormBase,
  type CreateNodeFormProps,
} from '#editor/sidebar/document-tree'

import { messages } from './create-template-folder-form.lang.js'

export interface CreateTemplateFolderResult {
  templateTreeRowId: string
}

export function CreateTemplateFolderForm(
  props: CreateNodeFormProps<CreateTemplateFolderResult>,
) {
  const onCreate = useCreateTemplateFolder()
  return (
    <CreateFolderFormBase<CreateTemplateFolderResult>
      {...props}
      tree="template"
      onCreate={onCreate}
      messages={messages}
    />
  )
}
