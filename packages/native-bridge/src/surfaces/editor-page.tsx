'use client'

import { type CSSProperties, type ReactNode, useMemo } from 'react'

import { useBridge, usePageViewport, useSiteDirection } from '#bridge'

import styles from './richtext-surface.module.css'

const FIXED = { min: 1, max: 1 } as const

/** The page of a text editor, padded by the edges native's chrome covers. Text goes the way of a site from right to left, else of its first letters. */
export function EditorPage({ children }: { children: ReactNode }) {
  const { insets } = useBridge().configure
  const direction = useSiteDirection()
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
    <div className={styles['root']} style={style} dir={direction ?? 'auto'}>
      {children}
    </div>
  )
}
