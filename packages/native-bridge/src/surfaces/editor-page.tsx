'use client'

import { type CSSProperties, type ReactNode, useMemo } from 'react'

import { useBridge, usePageViewport } from '#bridge'

import styles from './richtext-surface.module.css'

const FIXED = { min: 1, max: 1 } as const

/** A page that is one text editor, padded by the edges native's chrome covers and kept at one size under a pinch. */
export function EditorPage({ children }: { children: ReactNode }) {
  const { insets } = useBridge().configure
  usePageViewport(FIXED)
  const style = useMemo(() => {
    const { top, right, bottom, left } = insets
    return {
      '--inset-top': `${top}px`,
      '--inset-right': `${right}px`,
      '--inset-bottom': `${bottom}px`,
      '--inset-left': `${left}px`,
    } as CSSProperties
  }, [insets])
  return (
    <div className={styles['root']} style={style}>
      {children}
    </div>
  )
}
