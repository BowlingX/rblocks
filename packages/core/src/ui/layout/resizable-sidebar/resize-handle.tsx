'use client'

import { cx } from 'cva'

import type { useResize } from './use-resize.js'

import styles from './styles.module.css'

export interface ResizeHandleProps {
  /** Side of the layout the resized element sits on; the handle is on its inner edge. */
  position: 'left' | 'right'
  /** Accessible name of the handle. */
  label: string
  handleProps: ReturnType<typeof useResize>['handleProps']
  width: number
  minWidth: number
  maxWidth: number
}

/** The drag handle on the inner edge of a resizable element, also adjustable with the arrow keys. */
export function ResizeHandle({
  position,
  label,
  handleProps,
  width,
  minWidth,
  maxWidth,
}: ResizeHandleProps) {
  return (
    <div
      className={cx(styles['handle'], styles[`handle-${position}`])}
      {...handleProps}
      tabIndex={0}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- custom pointer-driven resize handle; an <input type="range"> would not work here
      role="slider"
      aria-orientation="horizontal"
      aria-label={label}
      aria-valuemin={minWidth}
      aria-valuemax={maxWidth}
      aria-valuenow={width}
    />
  )
}
