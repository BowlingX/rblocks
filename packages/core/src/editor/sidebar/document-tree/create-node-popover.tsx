'use client'

import {
  type ComponentType,
  type ReactElement,
  type ReactNode,
  type RefObject,
  useCallback,
  useMemo,
  useState,
} from 'react'

import { cx } from 'cva'

import { framelessPanels } from '#ui/panel'
import { Popover } from '#ui/popover'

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

export interface CreateNodePopoverProps<TResult> {
  /** Accessible name for the popup dialog (also the visible title shown by the form). */
  title: string
  triggerRender: ReactElement
  triggerContent: ReactNode
  FormComponent: ComponentType<CreateNodeFormProps<TResult>>
  parentId?: string | null
  onCreated?: (result: TResult) => void
  anchor?: RefObject<HTMLElement | null>
}

export function CreateNodePopover<TResult>({
  title,
  triggerRender,
  triggerContent,
  FormComponent,
  parentId,
  onCreated,
  anchor,
}: CreateNodePopoverProps<TResult>) {
  const [open, setOpen] = useState(false)
  const popupProps = useMemo(
    () => ({
      className: cx(styles['popup'], framelessPanels),
      'aria-label': title,
    }),
    [title],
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

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      renderTrigger={triggerRender}
      triggerContent={triggerContent}
      popupProps={popupProps}
      positionerProps={positionerProps}
    >
      <FormComponent
        parentId={parentId}
        onCreated={handleCreated}
        onCancel={handleCancel}
      />
    </Popover>
  )
}
