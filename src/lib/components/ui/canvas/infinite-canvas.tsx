'use client'

import React, { useRef, useMemo, useEffect } from 'react'
import { useSpring, animated, useSpringRef } from '@react-spring/web'
import {
  CanvasContext,
  useInfiniteCanvas,
} from '@/lib/components/ui/canvas/useInfiniteCanvas'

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
  const springApi = useSpringRef()
  const state = useSpring({
    ref: springApi,
    from: {
      x: initialTranslateX,
      y: initialTranslateY,
      scale: initialScale,
      dragX: 0,
      dragY: 0,
      currentWindow: 0,
    },
  })

  const { isSpacePressed } = useInfiniteCanvas({
    canvasRef,
    maxZoom,
    minZoom,
    state,
    springApi,
  })

  const contextValue = useMemo(
    () => ({
      springApi,
      state,
      minZoom,
      maxZoom,
      outerCanvas: canvasRef,
    }),
    [state, minZoom, maxZoom, canvasRef],
  )

  return (
    <div
      tabIndex={0}
      ref={canvasRef}
      className={className}
      style={{
        overflow: 'hidden',
        cursor: isSpacePressed ? 'grab' : 'initial',
        border: '2px solid red',
        position: 'fixed',
        top: '0',
        left: '0',
        width: '50vw',
        height: '100vh',
        touchAction: 'none',
        userSelect: isSpacePressed ? 'none' : 'initial',
        ...style,
      }}
    >
      <animated.div
        className={contentClassName}
        style={{
          x: state.x,
          y: state.y,
          scale: state.scale,
          pointerEvents: isSpacePressed ? 'none' : 'all',
          transformOrigin: '0 0',
        }}
      >
        <CanvasContext value={contextValue}>{children}</CanvasContext>
      </animated.div>
    </div>
  )
}

export default InfiniteCanvas
