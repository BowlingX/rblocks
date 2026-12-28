'use client'

import { type CSSProperties, useMemo, useRef } from 'react'

import { cx } from 'cva'
import { useIntl } from 'react-intl'

import { ResizeHandle } from '#ui/layout/resize'
import { VIEWPORT_PRESET_BY_ID } from '#ui/viewport-presets'
import {
  type EditorFrame,
  MAX_VIEWPORT_WIDTH,
  MIN_VIEWPORT_WIDTH,
} from '#viewport'

import type { OverlayRect } from '../store.js'

import { useOverlayGesturePassthrough } from '../overlays/use-overlay-gesture-passthrough.js'
import { messages } from './frames.lang.js'
import styles from './frames.module.css'
import { useFrameEdgeDrag } from './use-frame-edge-drag.js'

export interface FrameEdgeHandleProps {
  frame: EditorFrame
  /** What the canvas shows of the frame, on screen. */
  rect: OverlayRect
  hidden: boolean
}

/** The handle on a frame's right edge, for a mouse or trackpad to give the frame another width. */
export function FrameEdgeHandle({ frame, rect, hidden }: FrameEdgeHandleProps) {
  const intl = useIntl()
  const ref = useRef<HTMLDivElement>(null)
  useOverlayGesturePassthrough(ref)
  const handleProps = useFrameEdgeDrag(frame)
  const style = useMemo<CSSProperties>(
    () => ({
      top: rect.top,
      left: rect.left + rect.width,
      height: rect.height,
    }),
    [rect],
  )
  return (
    <div
      ref={ref}
      data-canvas-overlay="true"
      className={cx(styles['edge'], hidden && styles['isHidden'])}
      style={style}
    >
      <ResizeHandle
        position="left"
        label={intl.formatMessage(messages.widthOf, {
          name: intl.formatMessage(VIEWPORT_PRESET_BY_ID[frame.viewport].label),
        })}
        size={frame.width}
        minSize={MIN_VIEWPORT_WIDTH}
        maxSize={MAX_VIEWPORT_WIDTH}
        handleProps={handleProps}
      />
    </div>
  )
}
