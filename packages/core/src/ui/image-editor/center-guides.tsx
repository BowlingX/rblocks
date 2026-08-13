'use client'

import { cx } from 'cva'

import type { NormRect } from './image-transform.js'

import styles from './styles.module.css'

const CENTER_THRESHOLD = 0.012

interface CenterGuidesProps {
  crop: NormRect
  active: boolean
}

/** Image-center lines, shown only while a drag is near the center it snaps to. */
export function CenterGuides({ crop, active }: CenterGuidesProps) {
  const nearX = Math.abs(crop.x + crop.width / 2 - 0.5) < CENTER_THRESHOLD
  const nearY = Math.abs(crop.y + crop.height / 2 - 0.5) < CENTER_THRESHOLD
  return (
    <>
      <div
        className={cx(styles['guide'], styles['guideVertical'])}
        aria-hidden
        data-visible={active && nearX}
      />
      <div
        className={cx(styles['guide'], styles['guideHorizontal'])}
        aria-hidden
        data-visible={active && nearY}
      />
    </>
  )
}
