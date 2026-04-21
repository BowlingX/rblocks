'use client'

import { type CSSProperties, useMemo } from 'react'

import { clsx } from 'clsx'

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
  return <span className={clsx(styles['swatch'], className)} style={style} />
}
