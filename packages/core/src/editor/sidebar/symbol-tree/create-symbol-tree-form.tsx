'use client'

import { useCallback } from 'react'

import { useCreateSymbol } from '#cms/symbol-tree'
import {
  CreateTypedNodeForm,
  type CreateNodeFormProps,
  type CreateTypedNodeValues,
} from '#editor/sidebar/document-tree'

import { messages } from './create-symbol-tree-form.lang.js'

export interface CreateSymbolTreeResult {
  symbolTreeRowId: string
}

const NO_TYPES: never[] = []

export function CreateSymbolTreeForm({
  parentId,
  onCreated,
  onCancel,
}: CreateNodeFormProps<CreateSymbolTreeResult>) {
  const createSymbol = useCreateSymbol()
  const handleCreate = useCallback(
    async (values: CreateTypedNodeValues) => {
      const result = await createSymbol({
        name: values.name,
        slug: values.slug,
        parentId: parentId ?? null,
      })
      return { symbolTreeRowId: result.symbolTreeRowId }
    },
    [createSymbol, parentId],
  )

  return (
    <CreateTypedNodeForm<CreateSymbolTreeResult>
      onCreated={onCreated}
      onCancel={onCancel}
      documentTypes={NO_TYPES}
      onCreate={handleCreate}
      messages={messages}
    />
  )
}
