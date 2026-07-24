'use client'

import {
  type ComponentProps,
  memo,
  useCallback,
  useEffect,
  useMemo,
} from 'react'

import { useStore } from 'zustand'
import { useShallow } from 'zustand/react/shallow'

import { InfiniteCanvas } from '#ui/canvas'
import { useCanvasKeyBindings } from '#ui/canvas/hooks'

import { useEditorStore } from '../store.js'
import { useUndoManager } from '../undo-context.js'
import { useEditorCanvasContext } from './editor-canvas-context.js'

type EditorCanvasProps = Omit<
  ComponentProps<typeof InfiniteCanvas>,
  'onTransformStart' | 'onTransformEnd' | 'onScaleChange' | 'ref'
>

/**
 * EditorCanvas wraps InfiniteCanvas and automatically integrates with the
 * editor store for transform state, content element ref tracking, and
 * provides canvas controls via a Zustand store + context.
 *
 * Must be rendered inside an `<EditorCanvasProvider>`.
 */
export const EditorCanvas = memo(function EditorCanvas({
  children,
  ...canvasProps
}: EditorCanvasProps) {
  const { store, canvasRef } = useEditorCanvasContext()

  const {
    setIsCanvasTransforming,
    setTransformedElementRef,
    setCanvasElement,
  } = useEditorStore(
    useShallow((s) => ({
      setIsCanvasTransforming: s.setIsCanvasTransforming,
      setTransformedElementRef: s.setTransformedElementRef,
      setCanvasElement: s.setCanvasElement,
    })),
  )

  // Register refs with the editor store on mount
  useEffect(() => {
    setTransformedElementRef({
      get current() {
        return canvasRef.current?.contentElement ?? null
      },
    })
    setCanvasElement(canvasRef.current?.canvasElement ?? null)

    return () => {
      setCanvasElement(null)
    }
  }, [setTransformedElementRef, setCanvasElement, canvasRef])

  const handleScaleChange = useCallback(
    (scale: number) => {
      canvasRef.current?.contentElement?.style.setProperty(
        '--blocks-canvas-inverse-scale',
        String(1 / scale),
      )
      const next = Math.round(scale * 100)
      if (store.getState().zoom === next) return
      store.setState({ zoom: next })
    },
    [store, canvasRef],
  )

  const handleTransformStart = useCallback(() => {
    setIsCanvasTransforming(true)
  }, [setIsCanvasTransforming])

  const handleTransformEnd = useCallback(() => {
    setIsCanvasTransforming(false)
  }, [setIsCanvasTransforming])

  // Key bindings — derive refs that read from canvasRef at event time
  const canvasElementRef = useMemo(
    () => ({
      get current() {
        return canvasRef.current?.canvasElement ?? null
      },
    }),
    [canvasRef],
  )

  const controlsRef = useMemo(
    () => ({
      get current() {
        return canvasRef.current
      },
    }),
    [canvasRef],
  )

  // Subscribe to tool for the useCanvasKeyBindings hook
  const { tool, setTool, setSpaceDragActive } = useStore(
    store,
    useShallow((s) => ({
      tool: s.tool,
      setTool: s.setTool,
      setSpaceDragActive: s.setSpaceDragActive,
    })),
  )

  const { undo, redo } = useUndoManager()

  useCanvasKeyBindings({
    controlsRef,
    tool,
    canvasRef: canvasElementRef,
    onSpaceHoldChange: setSpaceDragActive,
    onToolChange: setTool,
    onUndo: undo,
    onRedo: redo,
  })

  return (
    <InfiniteCanvas
      ref={canvasRef}
      onTransformStart={handleTransformStart}
      onTransformEnd={handleTransformEnd}
      onScaleChange={handleScaleChange}
      {...canvasProps}
    >
      {children}
    </InfiniteCanvas>
  )
})
