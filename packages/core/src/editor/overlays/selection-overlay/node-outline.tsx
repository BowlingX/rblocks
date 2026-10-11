'use client'

import { memo } from 'react'

import { cva } from 'cva'

import type { OverlayRect } from '#editor/store.js'

import { rectToStyle } from '../rect-style.js'
import styles from './selection-overlay.module.css'

const outline = cva({
  base: styles['root'],
  variants: {
    variant: {
      hover: styles['variantHover'],
      parent: styles['variantParent'],
    },
    isSymbol: { true: styles['isSymbol'], false: '' },
    isDragging: { true: styles['isDragging'], false: '' },
  },
})

export interface NodeOutlineProps {
  rect: OverlayRect
  variant: 'hover' | 'parent'
  isSymbol?: boolean
  isDragging?: boolean
}

export const NodeOutline = memo(function NodeOutline({
  rect,
  variant,
  isSymbol = false,
  isDragging = false,
}: NodeOutlineProps) {
  return (
    <div
      className={outline({ variant, isSymbol, isDragging })}
      style={rectToStyle(rect)}
      data-canvas-overlay="true"
    />
  )
})
