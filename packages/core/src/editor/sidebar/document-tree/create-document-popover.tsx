'use client'

import { Plus } from 'lucide-react'

import type { CreatedNode } from '#cms/tree-core'

import {
  CreateNodePopover,
  type CreateNodeTriggerProps,
} from '#editor/create-node'

import { CreateDocumentForm } from './create-document-form.js'
import { messages } from './create-document-form.lang.js'

const TRIGGER_ICON = <Plus />

export function CreateDocumentPopover(
  props: CreateNodeTriggerProps<CreatedNode>,
) {
  return (
    <CreateNodePopover
      {...props}
      title={messages.title}
      label={messages.ariaLabel}
      icon={TRIGGER_ICON}
    >
      {(formProps) => <CreateDocumentForm {...formProps} />}
    </CreateNodePopover>
  )
}
