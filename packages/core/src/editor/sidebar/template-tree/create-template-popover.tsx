'use client'

import type { CreatedNode } from '#cms/tree-core'
import type { CreateNodeTriggerProps } from '#editor/create-node'

import { useCreateTemplate } from '#cms/template-tree'
import { CreateFlowPopover } from '#editor/create-document'

import { messages } from './create-template.lang.js'

export function CreateTemplatePopover(
  props: CreateNodeTriggerProps<CreatedNode>,
) {
  return (
    <CreateFlowPopover
      {...props}
      tree="template"
      messages={messages}
      onCreate={useCreateTemplate()}
    />
  )
}
