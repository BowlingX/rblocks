'use client'

import type { ComponentProps, ReactNode } from 'react'

import { surfaceFooter } from '#ui/surface'

import styles from './styles.module.css'

export interface PanelFooterProps extends ComponentProps<'div'> {
  /** The footer content */
  children: ReactNode
}

export function Footer({ children, className, ...rest }: PanelFooterProps) {
  return (
    <div
      className={surfaceFooter({ className: [className, styles['footer']] })}
      {...rest}
    >
      {children}
    </div>
  )
}
