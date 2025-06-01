import { useParentInfiniteCanvas } from '@/lib/components/ui/canvas/useInfiniteCanvas'
import { PropsWithChildren, RefObject, useRef } from 'react'

export const CanvasProxy = ({
  window,
  children,
  frameRef,
  mouseCoordRef,
}: PropsWithChildren<{
  window?: Window | null
  frameRef?: RefObject<HTMLElement | null>
  mouseCoordRef?: RefObject<{ x: number; y: number } | null>
}>) => {
  const wrapperRef = useRef<HTMLDivElement>(null)

  const { isSpacePressed } = useParentInfiniteCanvas({
    window,
    canvasRef: wrapperRef,
    frameRef,
    mouseCoordRef,
  })

  return (
    <div
      ref={wrapperRef}
      style={{
        touchAction: 'none',
        cursor: isSpacePressed ? 'grab' : 'initial',
        userSelect: isSpacePressed ? 'none' : 'initial',
      }}
      className="min-h-screen"
    >
      {children}
    </div>
  )
}
