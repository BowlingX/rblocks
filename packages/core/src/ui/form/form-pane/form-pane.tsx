'use client'

import type { ComponentProps } from 'react'

import { cx } from 'cva'

import { framelessPanels } from '#ui/panel'

import styles from './styles.module.css'

/** Fills a dialog region, e.g. a tab panel, with a scrolling `Body` above a pinned `Footer`. */
export function Root({ className, ...rest }: ComponentProps<'div'>) {
  return <div className={cx(styles['root'], className)} {...rest} />
}

/** Stacks titled panels and forms edge to edge and scrolls them. */
export function Body({ className, ...rest }: ComponentProps<'div'>) {
  return (
    <div className={cx(styles['body'], framelessPanels, className)} {...rest} />
  )
}
