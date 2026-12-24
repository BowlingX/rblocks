'use client'

import { Plus } from 'lucide-react'

import type { CreatedNode } from '#cms/tree-core'

import {
  CreateNodePopover,
  type CreateNodeTriggerProps,
} from '#editor/create-node'

import { CreateSymbolTreeForm } from './create-symbol-tree-form.js'
import { messages } from './create-symbol-tree-form.lang.js'

const TRIGGER_ICON = <Plus />

export function CreateSymbolPopover(
  props: CreateNodeTriggerProps<CreatedNode>,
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
