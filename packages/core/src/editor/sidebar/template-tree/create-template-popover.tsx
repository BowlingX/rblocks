'use client'

import { Plus } from 'lucide-react'

import type { CreatedNode } from '#cms/tree-core'

import {
  CreateNodePopover,
  type CreateNodeTriggerProps,
} from '#editor/create-node'

import { CreateTemplateForm } from './create-template-form.js'
import { messages } from './create-template-form.lang.js'

const TRIGGER_ICON = <Plus />

export function CreateTemplatePopover(
  props: CreateNodeTriggerProps<CreatedNode>,
) {
  return (
    <CreateNodePopover
      {...props}
      title={messages.title}
      label={messages.ariaLabel}
      icon={TRIGGER_ICON}
    >
      {(formProps) => <CreateTemplateForm {...formProps} />}
    </CreateNodePopover>
  )
}
