'use client'

import { cx } from 'cva'

import styles from './styles.module.css'

interface EdgeFadeProps {
  edge: 'start' | 'end'
  /** `div` for the skeleton, whose rows are not table markup. */
  as?: 'td' | 'div'
}

export function EdgeFade({ edge, as: Tag = 'td' }: EdgeFadeProps) {
  return (
    <Tag
      aria-hidden
      className={cx(
        styles['edgeFade'],
        edge === 'start' ? styles['edgeFadeStart'] : styles['edgeFadeEnd'],
      )}
    />
  )
}
