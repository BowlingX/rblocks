'use client'

import {
  type ReactElement,
  type ReactNode,
  type RefObject,
  useMemo,
} from 'react'

import { FolderPlus } from 'lucide-react'
import { useIntl } from 'react-intl'

import { CreateNodePopover } from '#editor/sidebar/document-tree'
import { IconButton } from '#ui/icon-button'

import {
  CreateTemplateFolderForm,
  type CreateTemplateFolderResult,
} from './create-template-folder-form.js'
import { messages } from './create-template-folder-form.lang.js'

export interface CreateTemplateFolderPopoverProps {
  parentId?: string | null
  onCreated?: (result: CreateTemplateFolderResult) => void
  triggerRender?: ReactElement
  triggerContent?: ReactNode
  anchor?: RefObject<HTMLElement | null>
}

const DEFAULT_TRIGGER_CONTENT = <FolderPlus />

export function CreateTemplateFolderPopover({
  parentId,
  onCreated,
  triggerRender,
  triggerContent = DEFAULT_TRIGGER_CONTENT,
  anchor,
}: CreateTemplateFolderPopoverProps) {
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
    <CreateNodePopover<CreateTemplateFolderResult>
      title={intl.formatMessage(messages.title)}
      triggerRender={triggerRender ?? defaultTriggerRender}
      triggerContent={triggerContent}
      FormComponent={CreateTemplateFolderForm}
      parentId={parentId}
      onCreated={onCreated}
      anchor={anchor}
    />
  )
}
