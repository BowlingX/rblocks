'use client'

import { type Ref, useMemo } from 'react'

import { type Box } from './box.js'
import styles from './content-controls.module.css'
import { boxStyle } from './content-marks.js'

/** Marks where a clicked control was, for its popup to stay at as the controls move on. */
export function Spot({ rect, ref }: { rect: Box; ref: Ref<HTMLDivElement> }) {
  const style = useMemo(() => boxStyle(rect), [rect])
  return <div ref={ref} aria-hidden className={styles['mark']} style={style} />
}
