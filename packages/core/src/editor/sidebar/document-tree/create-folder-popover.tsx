'use client'

import {
  type ReactElement,
  type ReactNode,
  type RefObject,
  useMemo,
} from 'react'

import { FolderPlus } from 'lucide-react'
import { useIntl } from 'react-intl'

import { IconButton } from '#ui/icon-button'

import {
  CreateFolderForm,
  type CreateFolderResult,
} from './create-folder-form.js'
import { messages } from './create-folder-popover.lang.js'
import { CreateNodePopover } from './create-node-popover.js'

export interface CreateFolderPopoverProps {
  /** Parent document-tree row ID. `null` (or omitted) creates a root folder. */
  parentId?: string | null
  /** Called with the new folder-tree row id on success. */
  onCreated?: (result: CreateFolderResult) => void
  triggerRender?: ReactElement
  triggerContent?: ReactNode
  /**
   * Shared positioner anchor. When set, the popover opens at this element's
   * position instead of the trigger — used to align multiple sibling popovers.
   */
  anchor?: RefObject<HTMLElement | null>
}

const DEFAULT_TRIGGER_CONTENT = <FolderPlus />

export function CreateFolderPopover({
  parentId,
  onCreated,
  triggerRender,
  triggerContent = DEFAULT_TRIGGER_CONTENT,
  anchor,
}: CreateFolderPopoverProps) {
  const intl = useIntl()
  const defaultTriggerRender = useMemo(
    () => (
      <IconButton
        size="sm"
        aria-label={intl.formatMessage(messages.addFolder)}
      />
    ),
    [intl],
  )
  return (
    <CreateNodePopover<CreateFolderResult>
      title={intl.formatMessage(messages.newFolder)}
      triggerRender={triggerRender ?? defaultTriggerRender}
      triggerContent={triggerContent}
      FormComponent={CreateFolderForm}
      parentId={parentId}
      onCreated={onCreated}
      anchor={anchor}
    />
  )
}
