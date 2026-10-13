'use client'

import { useMemo } from 'react'

import type { DropIndicatorState } from './use-tree-dnd.js'

import styles from './styles.module.css'
import { useTreeContext } from './tree-context.js'

interface TreeDropIndicatorProps {
  indicator: DropIndicatorState
}

const INDENT_PER_LEVEL = 16

export function TreeDropIndicator({ indicator }: TreeDropIndicatorProps) {
  const { position, y, depth, targetId } = indicator
  const { itemHeight } = useTreeContext()
  const indentWidth = depth * INDENT_PER_LEVEL

  const insideStyle = useMemo(
    () => ({ top: y, height: itemHeight, left: indentWidth }),
    [y, itemHeight, indentWidth],
  )
  const lineStyle = useMemo(
    () => ({ top: y - 1, left: indentWidth }),
    [y, indentWidth],
  )

  if (position === 'inside') {
    return (
      <div
        className={styles['dropIndicatorInside']}
        style={insideStyle}
        data-target={targetId}
      />
    )
  }

  return (
    <div
      className={styles['dropIndicator']}
      style={lineStyle}
      data-position={position}
      data-target={targetId}
    />
  )
}
