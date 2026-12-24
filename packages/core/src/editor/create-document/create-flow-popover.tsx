'use client'

import type { ComponentProps } from 'react'

import { Plus } from 'lucide-react'

import type { CreatedNode } from '#cms/tree-core'

import {
  CreateNodePopover,
  type CreateNodeTriggerProps,
} from '#editor/create-node'

import { CreateDocumentFlow } from './create-document-flow.js'

const TRIGGER_ICON = <Plus />

type CreateFlowPopoverProps = CreateNodeTriggerProps<CreatedNode> &
  Pick<
    ComponentProps<typeof CreateDocumentFlow>,
    'tree' | 'messages' | 'onCreate'
  >

export function CreateFlowPopover({
  tree,
  messages,
  onCreate,
  ...triggerProps
}: CreateFlowPopoverProps) {
  return (
    <CreateNodePopover
      {...triggerProps}
      title={messages.title}
      label={messages.ariaLabel}
      icon={TRIGGER_ICON}
    >
      {(formProps) => (
        <CreateDocumentFlow
          {...formProps}
          tree={tree}
          messages={messages}
          onCreate={onCreate}
        />
      )}
    </CreateNodePopover>
  )
}
