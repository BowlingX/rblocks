'use client'

import {
  type ReactElement,
  type ReactNode,
  type RefObject,
  useMemo,
} from 'react'

import { Plus } from 'lucide-react'
import { useIntl } from 'react-intl'

import { CreateNodePopover } from '#editor/sidebar/document-tree'
import { IconButton } from '#ui/icon-button'

import {
  CreateSymbolTreeForm,
  type CreateSymbolTreeResult,
} from './create-symbol-tree-form.js'
import { messages } from './create-symbol-tree-form.lang.js'

export interface CreateSymbolPopoverProps {
  parentId?: string | null
  onCreated?: (result: CreateSymbolTreeResult) => void
  triggerRender?: ReactElement
  triggerContent?: ReactNode
  anchor?: RefObject<HTMLElement | null>
}

const DEFAULT_TRIGGER_CONTENT = <Plus />

export function CreateSymbolPopover({
  parentId,
  onCreated,
  triggerRender,
  triggerContent = DEFAULT_TRIGGER_CONTENT,
  anchor,
}: CreateSymbolPopoverProps) {
  const intl = useIntl()
  const defaultTriggerRender = useMemo(
    () => (
      <IconButton
        size="sm"
        aria-label={intl.formatMessage(messages.ariaLabel)}
      />
    ),
    [intl],
  )
  return (
    <CreateNodePopover<CreateSymbolTreeResult>
      title={intl.formatMessage(messages.title)}
      triggerRender={triggerRender ?? defaultTriggerRender}
      triggerContent={triggerContent}
      FormComponent={CreateSymbolTreeForm}
      parentId={parentId}
      onCreated={onCreated}
      anchor={anchor}
    />
  )
}
