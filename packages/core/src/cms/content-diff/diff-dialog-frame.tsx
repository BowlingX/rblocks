'use client'

import type { ReactNode } from 'react'

import { Toolbar } from '#ui/toolbar'

import styles from './content-diff.module.css'

/** A flat toolbar over a scrolling diff region, filling a flush dialog body. */
export function DiffDialogFrame({
  toolbar,
  toolbarLabel,
  toolbarEnd,
  children,
}: {
  toolbar: ReactNode
  toolbarLabel: string
  toolbarEnd?: ReactNode
  children: ReactNode
}) {
  return (
    <>
      <Toolbar.Root
        variant="flat"
        className={styles['toolbar']}
        aria-label={toolbarLabel}
      >
        {toolbar}
        {toolbarEnd ? (
          <Toolbar.Group className={styles['toolbarEnd']}>
            {toolbarEnd}
          </Toolbar.Group>
        ) : null}
      </Toolbar.Root>
      <div className={styles['scroll']}>{children}</div>
    </>
  )
}
