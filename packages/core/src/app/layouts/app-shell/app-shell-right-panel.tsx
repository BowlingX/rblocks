'use client'

import { ResizableSidebar } from '#ui/layout/resizable-sidebar'

import styles from './styles.module.css'

export const AppShellRightPanel = () => {
  return (
    <ResizableSidebar title="Inspector" position="right" header="Inspector">
      <div className={styles['emptyTab']}>Nothing selected.</div>
    </ResizableSidebar>
  )
}
