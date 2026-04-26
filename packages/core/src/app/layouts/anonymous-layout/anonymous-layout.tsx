'use client'

import type { PropsWithChildren } from 'react'

import styles from './styles.module.css'

export const AnonymousLayout = ({ children }: PropsWithChildren) => {
  return (
    <div className={styles['root']}>
      <div className={styles['centered']}>{children}</div>
    </div>
  )
}
