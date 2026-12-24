'use client'

import { Plus } from 'lucide-react'

import type { CreatedNode } from '#cms/tree-core'

import { useCreateDocument } from '#cms/document-tree'
import { CreateDocumentFlow } from '#editor/create-document'
import {
  CreateNodePopover,
  type CreateNodeTriggerProps,
} from '#editor/create-node'

import { messages } from './create-document.lang.js'

const TRIGGER_ICON = <Plus />

export function CreateDocumentPopover(
  props: CreateNodeTriggerProps<CreatedNode>,
) {
  const create = useCreateDocument()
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
          tree="document"
          messages={messages}
          onCreate={create}
        />
      )}
    </CreateNodePopover>
  )
}
