'use client'

import type { ReactNode, Ref } from 'react'

import { cx } from 'cva'

import styles from './styles.module.css'

interface RootProps {
  /** Additional class name */
  className?: string
  /** Marks the layout as an editor instance boundary for input routing. */
  instanceId?: string
  children: ReactNode
  ref?: Ref<HTMLDivElement>
}

function Root({ className, instanceId, children, ref }: RootProps) {
  return (
    <div
      ref={ref}
      data-editor-root
      data-editor-instance={instanceId}
      className={cx(styles['root'], className)}
    >
      {children}
    </div>
  )
}

interface MainProps {
  /** Additional class name */
  className?: string
  children: ReactNode
}

function Main({ className, children }: MainProps) {
  return <main className={cx(styles['canvas'], className)}>{children}</main>
}

export const EditorLayout = {
  Root,
  Main,
}

export type {
  RootProps as EditorLayoutRootProps,
  MainProps as EditorLayoutMainProps,
}
