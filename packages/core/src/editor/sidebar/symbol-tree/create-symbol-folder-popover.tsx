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
  CreateSymbolFolderForm,
  type CreateSymbolFolderResult,
} from './create-symbol-folder-form.js'
import { messages } from './create-symbol-folder-form.lang.js'

export interface CreateSymbolFolderPopoverProps {
  parentId?: string | null
  onCreated?: (result: CreateSymbolFolderResult) => void
  triggerRender?: ReactElement
  triggerContent?: ReactNode
  anchor?: RefObject<HTMLElement | null>
}

const DEFAULT_TRIGGER_CONTENT = <FolderPlus />

export function CreateSymbolFolderPopover({
  parentId,
  onCreated,
  triggerRender,
  triggerContent = DEFAULT_TRIGGER_CONTENT,
  anchor,
}: CreateSymbolFolderPopoverProps) {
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
    <CreateNodePopover<CreateSymbolFolderResult>
      title={intl.formatMessage(messages.title)}
      triggerRender={triggerRender ?? defaultTriggerRender}
      triggerContent={triggerContent}
      FormComponent={CreateSymbolFolderForm}
      parentId={parentId}
      onCreated={onCreated}
      anchor={anchor}
    />
  )
}
