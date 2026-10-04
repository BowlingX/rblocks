'use client'

import { Plus } from 'lucide-react'

import {
  CreateNodePopover,
  type CreateNodeTriggerProps,
} from '#editor/create-node'

import {
  CreateTemplateForm,
  type CreateTemplateResult,
} from './create-template-form.js'
import { messages } from './create-template-form.lang.js'

const TRIGGER_ICON = <Plus />

export function CreateTemplatePopover(
  props: CreateNodeTriggerProps<CreateTemplateResult>,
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
