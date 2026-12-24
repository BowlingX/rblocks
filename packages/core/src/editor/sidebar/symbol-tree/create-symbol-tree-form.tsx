'use client'

import { useCallback } from 'react'

import type { CreatedNode } from '#cms/tree-core'
import type { CreateNodeFormProps } from '#editor/create-node'

import { useCreateSymbol } from '#cms/symbol-tree'
import {
  CreateTypedNodeForm,
  type CreateTypedNodeValues,
} from '#editor/sidebar/document-tree'

import { messages } from './create-symbol-tree-form.lang.js'

const NO_TYPES: never[] = []

export function CreateSymbolTreeForm({
  onCreated,
  onCancel,
}: CreateNodeFormProps<CreatedNode>) {
  const createSymbol = useCreateSymbol()
  const create = useCallback(
    ({ name, slug, parentId }: CreateTypedNodeValues) =>
      createSymbol({ name, slug, parentId }),
    [createSymbol],
  )
  return (
    <CreateTypedNodeForm
      tree="symbol"
      onCreated={onCreated}
      onCancel={onCancel}
      documentTypes={NO_TYPES}
      onCreate={create}
      messages={messages}
    />
  )
}
