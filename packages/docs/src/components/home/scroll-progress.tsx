'use client'

import { type ReactNode, useRef } from 'react'

import { ENTER, REST } from './content-steps'
import styles from './scroll-progress.module.css'
import { useScrolledScreens } from './use-scrolled-screens'

interface ScrollProgressProps {
  children: ReactNode
}

/** A bar below the site header that fills while its children scroll by. It fades out as the last step of the content stack enters. */
export function ScrollProgress({ children }: ScrollProgressProps) {
  const pinnedRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)

  useScrolledScreens(pinnedRef, undefined, (screens, _reducedMotion, last) => {
    const { style } = barRef.current!
    const filled = Math.min(screens / (last - ENTER - REST), 1)
    style.setProperty('--filled', filled.toFixed(4))
    style.setProperty('--shown', ((last - REST - screens) / ENTER).toFixed(4))
  })

  return (
    <div>
      <div ref={pinnedRef} className={styles['pinned']} aria-hidden="true">
        <div ref={barRef} className={styles['bar']} />
      </div>
      {children}
    </div>
  )
}
