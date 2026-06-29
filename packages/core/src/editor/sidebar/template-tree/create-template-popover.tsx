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
  CreateTemplateForm,
  type CreateTemplateResult,
} from './create-template-form.js'
import { messages } from './create-template-form.lang.js'

export interface CreateTemplatePopoverProps {
  parentId?: string | null
  onCreated?: (result: CreateTemplateResult) => void
  triggerRender?: ReactElement
  triggerContent?: ReactNode
  anchor?: RefObject<HTMLElement | null>
}

const DEFAULT_TRIGGER_CONTENT = <Plus />

export function CreateTemplatePopover({
  parentId,
  onCreated,
  triggerRender,
  triggerContent = DEFAULT_TRIGGER_CONTENT,
  anchor,
}: CreateTemplatePopoverProps) {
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
    <CreateNodePopover<CreateTemplateResult>
      title={intl.formatMessage(messages.title)}
      triggerRender={triggerRender ?? defaultTriggerRender}
      triggerContent={triggerContent}
      FormComponent={CreateTemplateForm}
      parentId={parentId}
      onCreated={onCreated}
      anchor={anchor}
    />
  )
}
