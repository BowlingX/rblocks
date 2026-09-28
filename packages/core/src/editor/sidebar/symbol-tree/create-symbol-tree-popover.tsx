'use client'

import { type RefObject } from 'react'

import { Plus } from 'lucide-react'
import { useIntl } from 'react-intl'

import { CreateNodePopover } from '#editor/sidebar/document-tree'

import {
  CreateSymbolTreeForm,
  type CreateSymbolTreeResult,
} from './create-symbol-tree-form.js'
import { messages } from './create-symbol-tree-form.lang.js'

export interface CreateSymbolPopoverProps {
  onCreated?: (result: CreateSymbolTreeResult) => void
  anchor?: RefObject<HTMLElement | null>
}

const TRIGGER_ICON = <Plus />

export function CreateSymbolPopover({
  onCreated,
  anchor,
}: CreateSymbolPopoverProps) {
  const intl = useIntl()
  return (
    <CreateNodePopover<CreateSymbolTreeResult>
      title={intl.formatMessage(messages.title)}
      label={intl.formatMessage(messages.ariaLabel)}
      icon={TRIGGER_ICON}
      FormComponent={CreateSymbolTreeForm}
      onCreated={onCreated}
      anchor={anchor}
    />
  )
}
