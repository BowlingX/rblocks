'use client'

import {
  type ReactNode,
  type RefObject,
  useCallback,
  useMemo,
  useState,
} from 'react'

import { cx } from 'cva'
import { type MessageDescriptor, useIntl } from 'react-intl'

import { IconButton } from '#ui/icon-button'
import { framelessPanels } from '#ui/panel'
import { Popover } from '#ui/popover'
import { PopoverStack } from '#ui/popover-stack'

import styles from './create-node-popover.module.css'

const BASE_POSITIONER_PROPS = {
  side: 'right',
  align: 'start',
  sideOffset: 20,
  arrowPadding: 16,
} as const

export interface CreateNodeFormProps<TResult> {
  parentId?: string | null
  onCreated: (result: TResult) => void
  onCancel: () => void
}

export interface CreateNodeTriggerProps<TResult> {
  parentId?: string | null
  onCreated?: (result: TResult) => void
  /** Shared positioner anchor that aligns sibling popovers. */
  anchor?: RefObject<HTMLElement | null>
}

interface CreateNodePopoverProps<
  TResult,
> extends CreateNodeTriggerProps<TResult> {
  /** Accessible name for the popup dialog (also the visible title shown by the form). */
  title: MessageDescriptor
  /** Name of the icon trigger, shown as its tooltip */
  label: MessageDescriptor
  icon: ReactNode
  children: (formProps: CreateNodeFormProps<TResult>) => ReactNode
}

export function CreateNodePopover<TResult>({
  title,
  label,
  icon,
  children,
  parentId,
  onCreated,
  anchor,
}: CreateNodePopoverProps<TResult>) {
  const intl = useIntl()
  const [open, setOpen] = useState(false)
  const popupProps = useMemo(
    () => ({
      className: cx(styles['popup'], framelessPanels),
      'aria-label': intl.formatMessage(title),
    }),
    [intl, title],
  )
  const positionerProps = useMemo(
    () =>
      anchor ? { ...BASE_POSITIONER_PROPS, anchor } : BASE_POSITIONER_PROPS,
    [anchor],
  )

  const handleCreated = useCallback(
    (result: TResult) => {
      onCreated?.(result)
      setOpen(false)
    },
    [onCreated],
  )

  const handleCancel = useCallback(() => setOpen(false), [])
  const labelText = intl.formatMessage(label)
  const iconTrigger = useMemo(
    () => <IconButton size="sm" aria-label={labelText} />,
    [labelText],
  )

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      renderTrigger={iconTrigger}
      triggerContent={icon}
      tooltip={labelText}
      popupProps={popupProps}
      positionerProps={positionerProps}
    >
      <PopoverStack label={intl.formatMessage(title)}>
        {children({
          parentId,
          onCreated: handleCreated,
          onCancel: handleCancel,
        })}
      </PopoverStack>
    </Popover>
  )
}
