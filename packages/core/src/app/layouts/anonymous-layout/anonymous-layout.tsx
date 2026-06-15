'use client'

import type { PropsWithChildren } from 'react'

import { LanguageSwitcher } from '#app/intl'

import styles from './styles.module.css'

export const AnonymousLayout = ({ children }: PropsWithChildren) => {
  return (
    <div className={styles['root']}>
      <div className={styles['languageSwitcher']}>
        <LanguageSwitcher />
      </div>
      <div className={styles['centered']}>{children}</div>
    </div>
  )
}
