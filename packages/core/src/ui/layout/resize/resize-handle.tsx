'use client'

import { cx } from 'cva'

import type { ResizeSide, useResize } from './use-resize.js'

import styles from './resize-handle.module.css'

export interface ResizeHandleProps {
  /** Side of the layout the resized element sits on. */
  position: ResizeSide
  /** Accessible name of the handle. */
  label: string
  handleProps: ReturnType<typeof useResize>['handleProps']
  size: number
  minSize: number
  maxSize: number
  className?: string
}

/** The drag handle on the inner edge of a resizable element, also adjustable with the arrow keys. */
export function ResizeHandle({
  position,
  label,
  handleProps,
  size,
  minSize,
  maxSize,
  className,
}: ResizeHandleProps) {
  return (
    <div
      className={cx(styles['handle'], styles[`handle-${position}`], className)}
      {...handleProps}
      tabIndex={0}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- custom pointer-driven resize handle; an <input type="range"> would not work here
      role="slider"
      aria-orientation={position === 'bottom' ? 'vertical' : 'horizontal'}
      aria-label={label}
      aria-valuemin={minSize}
      aria-valuemax={maxSize}
      aria-valuenow={Math.round(size)}
    />
  )
}
