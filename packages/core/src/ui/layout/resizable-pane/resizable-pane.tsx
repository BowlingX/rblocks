'use client'

import { type CSSProperties, type ReactNode, useMemo } from 'react'

import { cx } from 'cva'

import { ResizeHandle } from '../resizable-sidebar/resize-handle.js'
import styles from './resizable-pane.module.css'
import { usePersistedResize } from './use-persisted-resize.js'

export interface ResizablePaneProps {
  /** Side of the layout the pane sits on; its handle is on the inner edge. */
  side: 'start' | 'end'
  /** Accessible name of the resize handle. */
  label: string
  defaultWidth: number
  minWidth: number
  maxWidth: number
  /** Remembers the width in local storage under this key. */
  storageKey?: string
  className?: string
  children: ReactNode
}

/** A column of a flex layout whose width the user drags, e.g. a list beside a grid. */
export function ResizablePane({
  side,
  label,
  defaultWidth,
  minWidth,
  maxWidth,
  storageKey,
  className,
  children,
}: ResizablePaneProps) {
  const { width, isResizing, handle } = usePersistedResize({
    position: side === 'start' ? 'left' : 'right',
    defaultWidth,
    minWidth,
    maxWidth,
    storageKey,
  })
  const style = useMemo(
    () => ({ '--pane-width': `${width}px` }) as CSSProperties,
    [width],
  )
  return (
    <div
      className={cx(styles['pane'], className)}
      style={style}
      data-resizing={isResizing || undefined}
    >
      {children}
      <ResizeHandle {...handle} label={label} />
    </div>
  )
}
