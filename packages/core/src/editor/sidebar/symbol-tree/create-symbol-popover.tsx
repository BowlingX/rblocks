'use client'

import type { CreatedNode } from '#cms/tree-core'
import type { CreateNodeTriggerProps } from '#editor/create-node'

import { useCreateSymbol } from '#cms/symbol-tree'
import { CreateFlowPopover } from '#editor/create-document'

import { messages } from './create-symbol.lang.js'

export function CreateSymbolPopover(
  props: CreateNodeTriggerProps<CreatedNode>,
) {
  return (
    <CreateFlowPopover
      {...props}
      tree="symbol"
      messages={messages}
      onCreate={useCreateSymbol()}
    />
  )
}
