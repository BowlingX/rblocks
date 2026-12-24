'use client'

import type { CreatedNode } from '#cms/tree-core'
import type { CreateNodeTriggerProps } from '#editor/create-node'

import { useCreateDocument } from '#cms/document-tree'
import { CreateFlowPopover } from '#editor/create-document'

import { messages } from './create-document.lang.js'

export function CreateDocumentPopover(
  props: CreateNodeTriggerProps<CreatedNode>,
) {
  return (
    <CreateFlowPopover
      {...props}
      tree="document"
      messages={messages}
      onCreate={useCreateDocument()}
    />
  )
}
