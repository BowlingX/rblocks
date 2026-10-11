'use client'

import { type CSSProperties, type ReactNode, useMemo } from 'react'

import { Drawer } from '@base-ui/react/drawer'
import { cx } from 'cva'
import { X } from 'lucide-react'
import { useIntl } from 'react-intl'

import { IconButton } from '#ui/icon-button'
import { usePersistedResize } from '#ui/layout/resizable-pane'
import { ResizeHandle } from '#ui/layout/resizable-sidebar'
import { backdrop } from '#ui/shared/backdrop.js'
import { surfaceFooter, surfaceHeader, surfaceTitle } from '#ui/surface'

import { messages } from './side-drawer.lang.js'
import styles from './side-drawer.module.css'

export interface SideDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** `permanent` stays beside the page without a backdrop and keeps it usable; `modal` covers the page with a backdrop and traps focus. */
  variant?: 'permanent' | 'modal'
  /** Positioned element a permanent drawer renders into, at its end edge; defaults to the document body. */
  container?: HTMLElement | null
  /** Heads the drawer and names it for assistive technology. */
  title: string
  /** Renders the title and a close button; turn it off when the content brings its own header with a `SideDrawerClose`, e.g. a form's panel header. */
  header?: boolean
  footer?: ReactNode
  /** Fills the region between header and footer, e.g. a `FormPane` or a `surfaceBody` block; it scrolls when taller. */
  children: ReactNode
  defaultWidth?: number
  minWidth?: number
  maxWidth?: number
  /** Remembers the width in local storage under this key. */
  storageKey?: string
}

/** Closes the drawer it sits in; for content that brings its own header. */
export function SideDrawerClose() {
  const intl = useIntl()
  return (
    <Drawer.Close
      render={
        <IconButton
          variant="ghost"
          size="sm"
          aria-label={intl.formatMessage(messages.close)}
        >
          <X />
        </IconButton>
      }
    />
  )
}

type DrawerPopupProps = Pick<
  SideDrawerProps,
  | 'title'
  | 'header'
  | 'footer'
  | 'children'
  | 'defaultWidth'
  | 'minWidth'
  | 'maxWidth'
  | 'storageKey'
>

function DrawerHeader({ title }: Pick<SideDrawerProps, 'title'>) {
  return (
    <div className={surfaceHeader({ class: styles['header'] })}>
      <Drawer.Title className={surfaceTitle()}>{title}</Drawer.Title>
      <SideDrawerClose />
    </div>
  )
}

function DrawerPopup({
  title,
  header = true,
  footer,
  children,
  defaultWidth = 480,
  minWidth = 320,
  maxWidth = 960,
  storageKey,
}: DrawerPopupProps) {
  const intl = useIntl()
  const { width, isResizing, handle } = usePersistedResize({
    position: 'right',
    defaultWidth,
    minWidth,
    maxWidth,
    storageKey,
  })
  const style = useMemo(
    () => ({ '--drawer-width': `${width}px` }) as CSSProperties,
    [width],
  )
  return (
    <Drawer.Popup
      className={styles['popup']}
      style={style}
      aria-label={header ? undefined : title}
      data-resizing={isResizing || undefined}
    >
      <ResizeHandle {...handle} label={intl.formatMessage(messages.resize)} />
      {header ? <DrawerHeader title={title} /> : null}
      <Drawer.Content className={styles['body']}>{children}</Drawer.Content>
      {footer ? <div className={surfaceFooter()}>{footer}</div> : null}
    </Drawer.Popup>
  )
}

/** A panel sliding in from the end edge, resizable by its inner edge. */
export function SideDrawer({
  open,
  onOpenChange,
  variant = 'permanent',
  container,
  ...popup
}: SideDrawerProps) {
  const modal = variant === 'modal'
  const contained = !modal && Boolean(container)
  return (
    <Drawer.Root
      open={open}
      onOpenChange={onOpenChange}
      modal={modal}
      disablePointerDismissal={!modal}
      swipeDirection="right"
    >
      <Drawer.Portal container={container}>
        {modal ? <Drawer.Backdrop className={backdrop()} /> : null}
        <Drawer.Viewport
          className={cx(
            styles['viewport'],
            contained ? styles['contained'] : styles['fixed'],
          )}
        >
          <DrawerPopup {...popup} />
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
