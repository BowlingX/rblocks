'use client'

import type { CreateNodeFormProps } from '#editor/create-node'

import { useCreateTemplate } from '#cms/template-tree'
import {
  CreateTypedNodeForm,
  useDocumentTypeOptions,
} from '#editor/sidebar/document-tree'

import { messages } from './create-template-form.lang.js'

export type CreateTemplateResult = Awaited<
  ReturnType<ReturnType<typeof useCreateTemplate>>
>

export function CreateTemplateForm({
  onCreated,
  onCancel,
}: CreateNodeFormProps<CreateTemplateResult>) {
  const documentTypes = useDocumentTypeOptions()
  const createTemplate = useCreateTemplate()
  return (
    <CreateTypedNodeForm
      tree="template"
      onCreated={onCreated}
      onCancel={onCancel}
      documentTypes={documentTypes}
      onCreate={createTemplate}
      messages={messages}
    />
  )
}
