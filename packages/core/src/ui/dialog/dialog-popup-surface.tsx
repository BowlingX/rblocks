'use client'

import { type ReactNode, useState } from 'react'

import { AboveRegion } from './above-region.js'
import styles from './styles.module.css'

/** The slot for `Above` followed by the dialog surface, shared by every dialog popup. */
export function PopupSurface({ children }: { children?: ReactNode }) {
  const [region, setRegion] = useState<HTMLDivElement | null>(null)
  return (
    <>
      <div ref={setRegion} className={styles['aboveRegion']} />
      <AboveRegion value={region}>
        <div className={styles['content']}>{children}</div>
      </AboveRegion>
    </>
  )
}
