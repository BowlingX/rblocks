'use client'

import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactElement,
  type RefObject,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
} from 'react'

import { cx } from 'cva'

import type { RichTextAssetsMeta } from '#schema'

import {
  useBubbleMenuElementRef,
  useBubbleMenuPortalProps,
  useBubbleMenuPositionerProps,
} from '#tiptap/bubble-menu/bubble-menu-element-context.jsx'
import { DROPDOWN_COLLISION_AVOIDANCE } from '#ui/form/popup-surface.js'
import { framelessPanels } from '#ui/panel'
import { Popover } from '#ui/popover'
import { LazyFallback } from '#ui/surface'
import { usePortalContainer } from '#ui/theme'

import type { LinkFormValues } from './link-mark-values.js'

const LinkPopoverForm = lazy(() =>
  import('#tiptap/toolbar/link-popover-form.jsx').then((module) => ({
    default: module.LinkPopoverForm,
  })),
)
import styles from './link-popover.module.css'

const POSITIONER_PROPS = {
  side: 'bottom',
  align: 'center',
  sideOffset: 8,
  collisionAvoidance: DROPDOWN_COLLISION_AVOIDANCE,
} as const

export interface LinkPopoverProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  trigger: ReactElement
  title: string
  initialValues: LinkFormValues
  editing: boolean
  assets?: RichTextAssetsMeta | null
  onSubmit: (values: LinkFormValues) => void
  onRemove: () => void
  /** Where focus returns on close, normally the editor's own DOM. */
  finalFocus?: RefObject<HTMLElement | null>
}

export function LinkPopover({
  open,
  onOpenChange,
  trigger,
  title,
  initialValues,
  editing,
  assets,
  onSubmit,
  onRemove,
  finalFocus,
}: LinkPopoverProps) {
  const menuRef = useBubbleMenuElementRef()
  const portalContainer = usePortalContainer()
  const portalProps = useBubbleMenuPortalProps()
  const positionerProps = useBubbleMenuPositionerProps(POSITIONER_PROPS)

  // In-canvas, Escape on `document` ends the whole editing session.
  const handleKeyDown = useCallback(
    (event: ReactKeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      onOpenChange(false)
    },
    [onOpenChange],
  )

  const popupProps = useMemo(
    () => ({
      'aria-label': title,
      className: cx(styles['popup'], framelessPanels),
      onKeyDown: handleKeyDown,
      ...(finalFocus ? { finalFocus } : {}),
    }),
    [title, handleKeyDown, finalFocus],
  )

  // Closes with the menu. Watches the portal container, not the menu's parent,
  // which is unset when a link click opens this before the menu has shown.
  useEffect(() => {
    if (!open || !portalContainer) return
    const observer = new MutationObserver(() => {
      const element = menuRef?.current
      if (element && !element.isConnected) onOpenChange(false)
    })
    observer.observe(portalContainer, { childList: true })
    return () => {
      observer.disconnect()
    }
  }, [open, menuRef, onOpenChange, portalContainer])

  const handleCancel = useCallback(() => onOpenChange(false), [onOpenChange])

  return (
    <Popover
      modal
      open={open}
      onOpenChange={onOpenChange}
      renderTrigger={trigger}
      tooltip={title}
      popupProps={popupProps}
      positionerProps={positionerProps}
      {...(portalProps ? { portalProps } : {})}
    >
      <Suspense fallback={<LazyFallback />}>
        <LinkPopoverForm
          assets={assets}
          initialValues={initialValues}
          editing={editing}
          onSubmit={onSubmit}
          onRemove={onRemove}
          onCancel={handleCancel}
        />
      </Suspense>
    </Popover>
  )
}
