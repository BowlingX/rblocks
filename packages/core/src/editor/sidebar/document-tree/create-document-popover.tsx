'use client'

import { Plus } from 'lucide-react'

import {
  CreateNodePopover,
  type CreateNodeTriggerProps,
} from '#editor/create-node'

import {
  CreateDocumentForm,
  type CreateDocumentResult,
} from './create-document-form.js'
import { messages } from './create-document-form.lang.js'

const TRIGGER_ICON = <Plus />

export function CreateDocumentPopover(
  props: CreateNodeTriggerProps<CreateDocumentResult>,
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
