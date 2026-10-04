'use client'

import { Plus } from 'lucide-react'

import {
  CreateNodePopover,
  type CreateNodeTriggerProps,
} from '#editor/create-node'

import {
  CreateSymbolTreeForm,
  type CreateSymbolTreeResult,
} from './create-symbol-tree-form.js'
import { messages } from './create-symbol-tree-form.lang.js'

const TRIGGER_ICON = <Plus />

export function CreateSymbolPopover(
  props: CreateNodeTriggerProps<CreateSymbolTreeResult>,
) {
  return (
    <CreateNodePopover
      {...props}
      title={messages.title}
      label={messages.ariaLabel}
      icon={TRIGGER_ICON}
    >
      {(formProps) => <CreateSymbolTreeForm {...formProps} />}
    </CreateNodePopover>
  )
}
