'use client'

import { type CSSProperties, type ReactElement, type Ref, useMemo } from 'react'

import styles from './styles.module.css'

interface VirtualizedRowProps {
  index: number
  start: number
  isFirst: boolean
  isDragging: boolean
  measureRef: Ref<HTMLDivElement>
  children: ReactElement
}

export function VirtualizedRow({
  index,
  start,
  isFirst,
  isDragging,
  measureRef,
  children,
}: VirtualizedRowProps) {
  const style = useMemo(
    () => ({ ['--virtual-start']: `${start}px` }) as CSSProperties,
    [start],
  )
  return (
    <div
      ref={measureRef}
      data-index={index}
      data-first={isFirst || undefined}
      data-dragging={isDragging || undefined}
      className={styles['itemOuter']}
      style={style}
    >
      {children}
    </div>
  )
}
