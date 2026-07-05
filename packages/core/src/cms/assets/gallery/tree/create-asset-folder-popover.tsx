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
  CreateAssetFolderForm,
  type CreateAssetFolderResult,
} from './create-asset-folder-form.js'
import { messages } from './create-asset-folder-form.lang.js'

export interface CreateAssetFolderPopoverProps {
  parentId?: string | null
  onCreated?: (result: CreateAssetFolderResult) => void
  triggerRender?: ReactElement
  triggerContent?: ReactNode
  anchor?: RefObject<HTMLElement | null>
}

const DEFAULT_TRIGGER_CONTENT = <FolderPlus />

export function CreateAssetFolderPopover({
  parentId,
  onCreated,
  triggerRender,
  triggerContent = DEFAULT_TRIGGER_CONTENT,
  anchor,
}: CreateAssetFolderPopoverProps) {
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
    <CreateNodePopover<CreateAssetFolderResult>
      title={intl.formatMessage(messages.title)}
      triggerRender={triggerRender ?? defaultTriggerRender}
      triggerContent={triggerContent}
      FormComponent={CreateAssetFolderForm}
      parentId={parentId}
      onCreated={onCreated}
      anchor={anchor}
    />
  )
}
