import { useParentInfiniteCanvas } from '@/lib/components/ui/canvas/useInfiniteCanvas'
import { PropsWithChildren, RefObject, useRef } from 'react'

export const CanvasProxy = ({
  window,
  children,
  frameRef,
}: PropsWithChildren<{
  window?: Window | null
  frameRef?: RefObject<HTMLElement | null>
}>) => {
  const wrapperRef = useRef<HTMLDivElement>(null)

  const { dragModeEnabled } = useParentInfiniteCanvas({
    window,
    canvasRef: wrapperRef,
    frameRef,
  })

  return (
    <div
      ref={wrapperRef}
      style={{
        touchAction: 'none',
        cursor: dragModeEnabled ? 'grab' : 'initial',
        userSelect: dragModeEnabled ? 'none' : 'initial',
      }}
      className="min-h-screen"
    >
      {children}
    </div>
  )
}
