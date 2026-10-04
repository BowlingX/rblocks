'use client'

import type { CreateNodeFormProps } from '#editor/create-node'

import { useCreateSymbol } from '#cms/symbol-tree'
import { CreateTypedNodeForm } from '#editor/sidebar/document-tree'

import { messages } from './create-symbol-tree-form.lang.js'

export type CreateSymbolTreeResult = Awaited<
  ReturnType<ReturnType<typeof useCreateSymbol>>
>

const NO_TYPES: never[] = []

export function CreateSymbolTreeForm({
  onCreated,
  onCancel,
}: CreateNodeFormProps<CreateSymbolTreeResult>) {
  const createSymbol = useCreateSymbol()
  return (
    <CreateTypedNodeForm
      tree="symbol"
      onCreated={onCreated}
      onCancel={onCancel}
      documentTypes={NO_TYPES}
      onCreate={createSymbol}
      messages={messages}
    />
  )
}
