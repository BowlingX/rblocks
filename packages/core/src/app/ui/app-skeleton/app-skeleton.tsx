'use client'

import { EditorLayout } from '#ui/layout/editor-layout'
import { VisuallyHidden } from '#ui/visually-hidden'

import styles from './styles.module.css'

export const AppSkeleton = () => {
  return (
    <EditorLayout.Root>
      <div className={styles['topbar']} aria-hidden />
      <div className={`${styles['sidebar']} ${styles['left']}`} aria-hidden />
      <EditorLayout.Main>
        <div className={styles['canvas']} aria-hidden />
      </EditorLayout.Main>
      <div className={`${styles['sidebar']} ${styles['right']}`} aria-hidden />
      <VisuallyHidden render={<output />}>Loading…</VisuallyHidden>
    </EditorLayout.Root>
  )
}
