'use client'

import { useLayoutEffect, useMemo, useRef } from 'react'

import { useIntl } from 'react-intl'

import type { Insets } from '#ui/canvas'

import { skeletonBar } from '#ui/shared/skeleton.js'

import { messages } from './canvas-skeleton.lang.js'
import styles from './canvas-skeleton.module.css'
import { useEditorFrameList } from './editor-frames-context.js'
import { FRAME_LABEL_SPACE } from './overlays/frame-label.js'

const LABEL_ROW_STYLE = { blockSize: FRAME_LABEL_SPACE }
const NAV_STYLES = ['3rem', '3.5rem', '2.75rem', '6rem'].map((width) => ({
  width,
}))
const TEXT_STYLES = ['46%', '62%', '38%'].map((width) => ({ width }))

interface CanvasSkeletonProps {
  /** Viewport padding the canvas fits the primary frame into. */
  framePadding: () => Required<Insets>
}

function usePlaceAtFrame(framePadding: () => Required<Insets>) {
  const ref = useRef<HTMLOutputElement>(null)
  useLayoutEffect(() => {
    const element = ref.current
    const parent = element?.offsetParent
    if (!element || !parent) return
    const padding = framePadding()
    const bounds = parent.getBoundingClientRect()
    Object.assign(element.style, {
      top: `${padding.top - FRAME_LABEL_SPACE - bounds.top}px`,
      left: `${padding.left - bounds.left}px`,
      right: `${padding.right - (window.innerWidth - bounds.right)}px`,
    })
  }, [framePadding])
  return ref
}

function usePrimaryFrameStyle() {
  const width = useEditorFrameList().find(
    (frame) => frame.role === 'primary',
  )?.width
  return useMemo(() => ({ maxInlineSize: width }), [width])
}

/** Placeholder for the primary canvas frame until its document first shows. */
export function CanvasSkeleton({ framePadding }: CanvasSkeletonProps) {
  const intl = useIntl()
  const ref = usePlaceAtFrame(framePadding)
  const pageStyle = usePrimaryFrameStyle()
  return (
    <output
      ref={ref}
      aria-busy="true"
      aria-label={intl.formatMessage(messages.loading)}
      className={styles['root']}
    >
      <div className={styles['page']} style={pageStyle}>
        <div className={styles['labelRow']} style={LABEL_ROW_STYLE}>
          <span className={skeletonBar({ className: styles['label'] })} />
        </div>
        <div className={styles['frame']}>
          <div className={styles['header']}>
            <span className={skeletonBar({ className: styles['logo'] })} />
            <div className={styles['nav']}>
              {NAV_STYLES.map((style) => (
                <span
                  key={style.width}
                  className={skeletonBar()}
                  style={style}
                />
              ))}
            </div>
          </div>
          <span className={skeletonBar({ className: styles['hero'] })} />
          <div className={styles['text']}>
            {TEXT_STYLES.map((style) => (
              <span
                key={style.width}
                className={skeletonBar({ shape: 'line' })}
                style={style}
              />
            ))}
          </div>
        </div>
      </div>
    </output>
  )
}
