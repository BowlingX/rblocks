'use client'

import { memo, useMemo } from 'react'

import { useShallow } from 'zustand/react/shallow'

import { useRichTextEditingStore } from '../richtext-store-context.js'
import { type MaskBox, maskGutters } from './mask-gutters.js'
import styles from './richtext-overlay.module.css'

export const Mask = memo(function Mask() {
  const { canvasPosition, dimensions } = useRichTextEditingStore(
    useShallow((s) => ({
      canvasPosition: s.canvasPosition,
      dimensions: s.dimensions,
    })),
  )
  if (!canvasPosition || !dimensions) return null
  return (
    <MaskRects
      top={canvasPosition.y}
      left={canvasPosition.x}
      width={dimensions.width}
      height={dimensions.height}
    />
  )
})

const MaskRects = memo(function MaskRects({
  top,
  left,
  width,
  height,
}: MaskBox) {
  const gutterStyles = useMemo(
    () => maskGutters({ top, left, width, height }),
    [top, left, width, height],
  )
  const outlineStyle = useMemo(
    () => ({ top, left, width, height }),
    [top, left, width, height],
  )

  return (
    <>
      {gutterStyles.map((style, i) => (
        <div
          // oxlint-disable-next-line eslint-plugin-react/no-array-index-key
          key={i}
          className={styles['gutter']}
          style={style}
          role="presentation"
        />
      ))}
      <div
        className={styles['outline']}
        style={outlineStyle}
        aria-hidden="true"
      />
    </>
  )
})
