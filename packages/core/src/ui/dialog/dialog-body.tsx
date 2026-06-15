'use client'

import type { ComponentProps, ReactNode } from 'react'

import { surfaceBody, SurfaceBodyProps } from '#ui/surface'

export interface DialogBodyProps
  extends SurfaceBodyProps, ComponentProps<'div'> {
  /** The body content */
  children: ReactNode
}

export function Body({ children, gap, className, ...rest }: DialogBodyProps) {
  return (
    <div className={surfaceBody({ gap, className })} {...rest}>
      {children}
    </div>
  )
}
