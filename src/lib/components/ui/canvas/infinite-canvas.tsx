'use client'

import React, { useRef } from 'react'
import { useSpring, animated, useSpringRef } from '@react-spring/web'
import {
  useInfiniteCanvas,
} from '@/lib/components/ui/canvas/useInfiniteCanvas'
import clsx from 'clsx'

interface InfiniteCanvasProps {
  children: React.ReactNode
  minZoom?: number
  maxZoom?: number
  className?: string
  style?: React.CSSProperties
  contentClassName?: string
  initialScale?: number
  initialTranslateX?: number
  initialTranslateY?: number
}

const InfiniteCanvas = ({
  children,
  minZoom = 0.1,
  maxZoom = 10,
  className,
  style,
  contentClassName,
  initialScale = 1,
  initialTranslateX = 0,
  initialTranslateY = 0,
}: InfiniteCanvasProps) => {
  const canvasRef = useRef<HTMLDivElement>(null)
  const transformedRef = useRef<HTMLDivElement>(null)
  const springApi = useSpringRef()
  const state = useSpring({
    ref: springApi,
    from: {
      x: initialTranslateX,
      y: initialTranslateY,
      scale: initialScale,
      dragX: 0,
      dragY: 0,
    },
  })

  const { dragModeEnabled, isDragging } = useInfiniteCanvas({
    canvasRef,
    maxZoom,
    minZoom,
    state,
    springApi,
  })

  return (
    <div
      tabIndex={0}
      ref={canvasRef}
      className={clsx(
        className,
        'fixed touch-none overflow-hidden focus-visible:outline-none',
      )}
      style={{
        cursor: dragModeEnabled
          ? isDragging
            ? 'grabbing'
            : 'grab'
          : 'initial',
        top: '0',
        left: '0',
        width: '100vw',
        height: '100vh',
        userSelect: dragModeEnabled ? 'none' : 'initial',
        ...style,
      }}
    >
      <animated.div
        ref={transformedRef}
        className={contentClassName}
        style={{
          x: state.x,
          y: state.y,
          scale: state.scale,
          pointerEvents: dragModeEnabled ? 'none' : 'all',
          transformOrigin: '0px 0px',
        }}
      >
        {children}
      </animated.div>
    </div>
  )
}

export default InfiniteCanvas
