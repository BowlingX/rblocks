'use client'

import { Dropzone } from '#ui/dropzone'

import styles from './styles.module.css'

export function GalleryDropOverlay({ dragging }: { dragging: boolean }) {
  if (!dragging) return null
  return (
    <div className={styles['dropOverlay']}>
      <Dropzone dragging className={styles['dropSurface']} />
    </div>
  )
}
