'use client'

import type { ComponentProps, ReactNode } from 'react'

import { surfaceFooter } from '#ui/surface'

export interface DialogFooterProps extends ComponentProps<'div'> {
  /** The footer content */
  children: ReactNode
}

export function Footer({ children, className, ...rest }: DialogFooterProps) {
  return (
    <div className={surfaceFooter({ class: className })} {...rest}>
      {children}
    </div>
  )
}
