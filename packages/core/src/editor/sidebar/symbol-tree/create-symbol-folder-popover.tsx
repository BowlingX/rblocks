'use client'

import { type RefObject } from 'react'

import { FolderPlus } from 'lucide-react'
import { useIntl } from 'react-intl'

import { CreateNodePopover } from '#editor/sidebar/document-tree'

import {
  CreateSymbolFolderForm,
  type CreateSymbolFolderResult,
} from './create-symbol-folder-form.js'
import { messages } from './create-symbol-folder-form.lang.js'

export interface CreateSymbolFolderPopoverProps {
  onCreated?: (result: CreateSymbolFolderResult) => void
  anchor?: RefObject<HTMLElement | null>
}

const TRIGGER_ICON = <FolderPlus />

export function CreateSymbolFolderPopover({
  onCreated,
  anchor,
}: CreateSymbolFolderPopoverProps) {
  const intl = useIntl()
  return (
    <CreateNodePopover<CreateSymbolFolderResult>
      title={intl.formatMessage(messages.title)}
      label={intl.formatMessage(messages.ariaLabel)}
      icon={TRIGGER_ICON}
      FormComponent={CreateSymbolFolderForm}
      onCreated={onCreated}
      anchor={anchor}
    />
  )
}
