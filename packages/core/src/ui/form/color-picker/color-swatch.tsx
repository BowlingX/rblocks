'use client'

import { type CSSProperties, useMemo } from 'react'

import { cx } from 'cva'

import { checkerboard } from './checkerboard.js'
import styles from './styles.module.css'

interface ColorSwatchProps {
  color: string | null
  className?: string
}

export function ColorSwatch({ color, className }: ColorSwatchProps) {
  const style = useMemo(
    () => (color ? ({ '--swatch-color': color } as CSSProperties) : undefined),
    [color],
  )
  return (
    <span
      className={cx(styles['swatch'], checkerboard(), className)}
      style={style}
    />
  )
}
