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

import { useBubbleMenuElementRef } from '#tiptap/bubble-menu/bubble-menu-element-context.jsx'
import { framelessPanels } from '#ui/panel'
import { Popover } from '#ui/popover'
import { Spinner } from '#ui/spinner'
import { surfaceLazyFallback } from '#ui/surface'
import { usePortalContainer } from '#ui/theme'

import type { LinkFormValues } from './link-mark-values.js'

// Lazy is load-bearing: a static import closes a runtime cycle through the
// json-form barrel, leaving unrelated consumers with undefined bindings.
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

  // Into the menu itself: `hide()` detaches that element, and every guard that
  // decides to hide asks whether focus is still inside it.
  const portalProps = useMemo(
    () => (menuRef ? { container: menuRef } : undefined),
    [menuRef],
  )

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

  // `hide()` detaches the menu, which would leave the picker open but orphaned.
  // Watches the portal container rather than the menu's parent, which is not
  // set yet when a link click opens this before the menu has shown.
  useEffect(() => {
    if (!open || !portalContainer) return
    const observer = new MutationObserver(() => {
      const element = menuRef?.current
      if (element && !element.isConnected) onOpenChange(false)
    })
    // The menu is appended as a direct child, so no subtree scan is needed.
    observer.observe(portalContainer, { childList: true })
    return () => {
      observer.disconnect()
    }
  }, [open, menuRef, onOpenChange, portalContainer])

  const handleCancel = useCallback(() => onOpenChange(false), [onOpenChange])

  return (
    <Popover
      open={open}
      onOpenChange={onOpenChange}
      renderTrigger={trigger}
      popupProps={popupProps}
      positionerProps={POSITIONER_PROPS}
      {...(portalProps ? { portalProps } : {})}
    >
      <Suspense
        fallback={
          <div className={surfaceLazyFallback()}>
            <Spinner />
          </div>
        }
      >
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
