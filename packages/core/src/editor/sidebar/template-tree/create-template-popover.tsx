'use client'

import { type RefObject } from 'react'

import { Plus } from 'lucide-react'
import { useIntl } from 'react-intl'

import { CreateNodePopover } from '#editor/sidebar/document-tree'

import {
  CreateTemplateForm,
  type CreateTemplateResult,
} from './create-template-form.js'
import { messages } from './create-template-form.lang.js'

export interface CreateTemplatePopoverProps {
  onCreated?: (result: CreateTemplateResult) => void
  anchor?: RefObject<HTMLElement | null>
}

const TRIGGER_ICON = <Plus />

export function CreateTemplatePopover({
  onCreated,
  anchor,
}: CreateTemplatePopoverProps) {
  const intl = useIntl()
  return (
    <CreateNodePopover<CreateTemplateResult>
      title={intl.formatMessage(messages.title)}
      label={intl.formatMessage(messages.ariaLabel)}
      icon={TRIGGER_ICON}
      FormComponent={CreateTemplateForm}
      onCreated={onCreated}
      anchor={anchor}
    />
  )
}
