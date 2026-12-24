'use client'

import { Plus } from 'lucide-react'

import type { CreatedNode } from '#cms/tree-core'

import { useCreateTemplate } from '#cms/template-tree'
import { CreateDocumentFlow } from '#editor/create-document'
import {
  CreateNodePopover,
  type CreateNodeTriggerProps,
} from '#editor/create-node'

import { messages } from './create-template.lang.js'

const TRIGGER_ICON = <Plus />

export function CreateTemplatePopover(
  props: CreateNodeTriggerProps<CreatedNode>,
) {
  const create = useCreateTemplate()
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
          tree="template"
          messages={messages}
          onCreate={create}
        />
      )}
    </CreateNodePopover>
  )
}
