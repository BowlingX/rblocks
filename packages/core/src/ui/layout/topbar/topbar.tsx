'use client'

import type { ReactNode, Ref } from 'react'

import { cx } from 'cva'

import styles from './styles.module.css'

interface TopbarProps {
  /** Menubar content (left side) */
  menubar?: ReactNode
  /** Center actions content */
  actions?: ReactNode
  /** Trailing content (right side) */
  trailing?: ReactNode
  /** Additional class name */
  className?: string
  ref?: Ref<HTMLElement>
}

function Topbar({ menubar, actions, trailing, className, ref }: TopbarProps) {
  return (
    <header
      ref={ref}
      data-blocks-topbar
      className={cx(styles['root'], className)}
    >
      <div className={styles['start']}>{menubar}</div>
      {actions && <div className={styles['center']}>{actions}</div>}
      <div className={styles['end']}>{trailing}</div>
    </header>
  )
}

export { Topbar, type TopbarProps }
