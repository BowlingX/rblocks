'use client'

import { Plus } from 'lucide-react'

import type { CreatedNode } from '#cms/tree-core'

import { useCreateSymbol } from '#cms/symbol-tree'
import { CreateDocumentFlow } from '#editor/create-document'
import {
  CreateNodePopover,
  type CreateNodeTriggerProps,
} from '#editor/create-node'

import { messages } from './create-symbol.lang.js'

const TRIGGER_ICON = <Plus />

export function CreateSymbolPopover(
  props: CreateNodeTriggerProps<CreatedNode>,
) {
  const create = useCreateSymbol()
  return (
    <CreateNodePopover
      {...props}
      title={messages.title}
      label={messages.ariaLabel}
      icon={TRIGGER_ICON}
    >
      {(formProps) => (
        <CreateDocumentFlow
          {...formProps}
          tree="symbol"
          messages={messages}
          onCreate={create}
        />
      )}
    </CreateNodePopover>
  )
}
