'use client'

import { type RefObject } from 'react'

import { FolderPlus } from 'lucide-react'
import { useIntl } from 'react-intl'

import { CreateNodePopover } from '#editor/sidebar/document-tree'

import {
  CreateAssetFolderForm,
  type CreateAssetFolderResult,
} from './create-asset-folder-form.js'
import { messages } from './create-asset-folder-form.lang.js'

export interface CreateAssetFolderPopoverProps {
  parentId?: string | null
  onCreated?: (result: CreateAssetFolderResult) => void
  anchor?: RefObject<HTMLElement | null>
}

const TRIGGER_ICON = <FolderPlus />

export function CreateAssetFolderPopover({
  parentId,
  onCreated,
  anchor,
}: CreateAssetFolderPopoverProps) {
  const intl = useIntl()
  return (
    <CreateNodePopover<CreateAssetFolderResult>
      title={intl.formatMessage(messages.title)}
      label={intl.formatMessage(messages.ariaLabel)}
      icon={TRIGGER_ICON}
      FormComponent={CreateAssetFolderForm}
      parentId={parentId}
      onCreated={onCreated}
      anchor={anchor}
    />
  )
}
