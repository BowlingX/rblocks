'use client'

import { type RefObject } from 'react'

import { FolderPlus } from 'lucide-react'
import { useIntl } from 'react-intl'

import { CreateNodePopover } from '#editor/sidebar/document-tree'

import {
  CreateTemplateFolderForm,
  type CreateTemplateFolderResult,
} from './create-template-folder-form.js'
import { messages } from './create-template-folder-form.lang.js'

export interface CreateTemplateFolderPopoverProps {
  onCreated?: (result: CreateTemplateFolderResult) => void
  anchor?: RefObject<HTMLElement | null>
}

const TRIGGER_ICON = <FolderPlus />

export function CreateTemplateFolderPopover({
  onCreated,
  anchor,
}: CreateTemplateFolderPopoverProps) {
  const intl = useIntl()
  return (
    <CreateNodePopover<CreateTemplateFolderResult>
      title={intl.formatMessage(messages.title)}
      label={intl.formatMessage(messages.ariaLabel)}
      icon={TRIGGER_ICON}
      FormComponent={CreateTemplateFolderForm}
      onCreated={onCreated}
      anchor={anchor}
    />
  )
}
