'use client'

import {
  type ReactElement,
  type ReactNode,
  type RefObject,
  useMemo,
} from 'react'

import { Plus } from 'lucide-react'
import { useIntl } from 'react-intl'

import { IconButton } from '#ui/icon-button'

import {
  CreateDocumentForm,
  type CreateDocumentResult,
} from './create-document-form.js'
import { messages } from './create-document-popover.lang.js'
import { CreateNodePopover } from './create-node-popover.js'

export interface CreateDocumentPopoverProps {
  /** Parent document-tree row ID. `null` (or omitted) creates a root document. */
  parentId?: string | null
  /** Called with the new document-tree row id + document id on success. */
  onCreated?: (result: CreateDocumentResult) => void
  /**
   * Optional trigger element. The Popover always renders a button — pass JSX
   * here only if you want a custom trigger (e.g. `<IconButton/>`).
   */
  triggerRender?: ReactElement
  triggerContent?: ReactNode
  /**
   * Shared positioner anchor. When set, the popover opens at this element's
   * position instead of the trigger — used to align multiple sibling popovers.
   */
  anchor?: RefObject<HTMLElement | null>
}

const DEFAULT_TRIGGER_CONTENT = <Plus />

/**
 * Thin popover wrapper around {@link CreateDocumentForm}. Owns the open/close
 * state; the form owns its own values, validation, and submission. On
 * successful creation the popover closes and the parent's `onCreated`
 * callback fires.
 */
export function CreateDocumentPopover({
  parentId,
  onCreated,
  triggerRender,
  triggerContent = DEFAULT_TRIGGER_CONTENT,
  anchor,
}: CreateDocumentPopoverProps) {
  const intl = useIntl()
  const defaultTriggerRender = useMemo(
    () => (
      <IconButton
        size="sm"
        aria-label={intl.formatMessage(messages.addDocument)}
      />
    ),
    [intl],
  )
  return (
    <CreateNodePopover<CreateDocumentResult>
      title={intl.formatMessage(messages.newDocument)}
      triggerRender={triggerRender ?? defaultTriggerRender}
      triggerContent={triggerContent}
      FormComponent={CreateDocumentForm}
      parentId={parentId}
      onCreated={onCreated}
      anchor={anchor}
    />
  )
}
