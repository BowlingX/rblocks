'use client'

import type { ComponentProps, ReactNode } from 'react'

import { surfaceBody, SurfaceBodyProps } from '#ui/surface'

import styles from './styles.module.css'

export interface DialogBodyProps
  extends SurfaceBodyProps, ComponentProps<'div'> {
  /** The body content */
  children: ReactNode
  /** Drops the padding and keeps one height, for a body hosting its own layout such as tabs or a `FormPane`. */
  fill?: boolean
}

export function Body({
  children,
  gap,
  fill = false,
  className,
  ...rest
}: DialogBodyProps) {
  return (
    <div
      className={surfaceBody({
        gap,
        className: [fill && styles['bodyFill'], className],
      })}
      {...rest}
    >
      {children}
    </div>
  )
}
