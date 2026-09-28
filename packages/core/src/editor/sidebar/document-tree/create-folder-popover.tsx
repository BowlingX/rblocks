'use client'

import { type RefObject } from 'react'

import { FolderPlus } from 'lucide-react'
import { useIntl } from 'react-intl'

import {
  CreateFolderForm,
  type CreateFolderResult,
} from './create-folder-form.js'
import { messages } from './create-folder-popover.lang.js'
import { CreateNodePopover } from './create-node-popover.js'

export interface CreateFolderPopoverProps {
  /** Called with the new folder-tree row id on success. */
  onCreated?: (result: CreateFolderResult) => void
  /**
   * Shared positioner anchor. When set, the popover opens at this element's
   * position instead of the trigger — used to align multiple sibling popovers.
   */
  anchor?: RefObject<HTMLElement | null>
}

const TRIGGER_ICON = <FolderPlus />

export function CreateFolderPopover({
  onCreated,
  anchor,
}: CreateFolderPopoverProps) {
  const intl = useIntl()
  return (
    <CreateNodePopover<CreateFolderResult>
      title={intl.formatMessage(messages.newFolder)}
      label={intl.formatMessage(messages.addFolder)}
      icon={TRIGGER_ICON}
      FormComponent={CreateFolderForm}
      onCreated={onCreated}
      anchor={anchor}
    />
  )
}
