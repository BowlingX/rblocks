'use client'

import { type RefObject } from 'react'

import { Plus } from 'lucide-react'
import { useIntl } from 'react-intl'

import {
  CreateDocumentForm,
  type CreateDocumentResult,
} from './create-document-form.js'
import { messages } from './create-document-popover.lang.js'
import { CreateNodePopover } from './create-node-popover.js'

export interface CreateDocumentPopoverProps {
  /** Called with the new document-tree row id + document id on success. */
  onCreated?: (result: CreateDocumentResult) => void
  /**
   * Optional trigger element. The Popover always renders a button — pass JSX
   * here only if you want a custom trigger (e.g. `<IconButton/>`).
   */
  /**
   * Shared positioner anchor. When set, the popover opens at this element's
   * position instead of the trigger — used to align multiple sibling popovers.
   */
  anchor?: RefObject<HTMLElement | null>
}

const TRIGGER_ICON = <Plus />

/**
 * Thin popover wrapper around {@link CreateDocumentForm}. Owns the open/close
 * state; the form owns its own values, validation, and submission. On
 * successful creation the popover closes and the parent's `onCreated`
 * callback fires.
 */
export function CreateDocumentPopover({
  onCreated,
  anchor,
}: CreateDocumentPopoverProps) {
  const intl = useIntl()
  return (
    <CreateNodePopover<CreateDocumentResult>
      title={intl.formatMessage(messages.newDocument)}
      label={intl.formatMessage(messages.addDocument)}
      icon={TRIGGER_ICON}
      FormComponent={CreateDocumentForm}
      onCreated={onCreated}
      anchor={anchor}
    />
  )
}
