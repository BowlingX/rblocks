import { useParentInfiniteCanvas } from '@/lib/components/ui/canvas/useInfiniteCanvas'
import { PropsWithChildren, useRef } from 'react'

export const CanvasProxy = ({
  window,
  children,
}: PropsWithChildren<{ window?: Window | null }>) => {
  const wrapperRef = useRef<HTMLDivElement>(null)

  const { isSpacePressed } = useParentInfiniteCanvas({
    window,
    canvasRef: wrapperRef,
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
