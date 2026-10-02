'use client'

import { cx } from 'cva'

import { scrollFade } from '#ui/shared/scroll-fade.js'

import styles from './styles.module.css'

interface EdgeFadeProps {
  edge: 'start' | 'end'
  /** `div` for the skeleton, whose rows are not table markup. */
  as?: 'td' | 'div'
}

const edgeClassName = {
  start: cx(scrollFade({ edge: 'inlineStart' }), styles['edgeFadeStart']),
  end: cx(scrollFade({ edge: 'inlineEnd' }), styles['edgeFadeEnd']),
}

export function EdgeFade({ edge, as: Tag = 'td' }: EdgeFadeProps) {
  return <Tag aria-hidden className={edgeClassName[edge]} />
}
