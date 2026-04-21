'use client'

import type { ReactNode, Ref } from 'react'

import { clsx } from 'clsx'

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
    <header ref={ref} className={clsx(styles['root'], className)}>
      <div className={styles['start']}>{menubar}</div>
      {actions && <div className={styles['center']}>{actions}</div>}
      <div className={styles['end']}>{trailing}</div>
    </header>
  )
}

export { Topbar, type TopbarProps }
