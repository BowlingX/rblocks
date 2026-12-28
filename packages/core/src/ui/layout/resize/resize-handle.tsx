'use client'

import type { HTMLAttributes } from 'react'

import { cx } from 'cva'

import type { useResize } from './use-resize.js'

import styles from './resize-handle.module.css'

type ResizeHandleProps = Omit<
  ReturnType<typeof useResize>['handle'],
  'handleProps'
> & {
  handleProps: HTMLAttributes<HTMLDivElement>
  /** Accessible name of the handle. */
  label: string
  className?: string
}

/** The drag handle on the inner edge of its resizable parent, also adjustable with the arrow keys. */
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
