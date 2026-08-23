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

import {
  isEditorInstanceActive,
  useEditorInstanceId,
} from '../editor-instance-context.js'
import { useEditorStore } from '../editor-store-context.js'
import { useUndoManager } from '../undo-context.js'
import { isCanvasOverlayElement } from '../utils.js'
import { useEditorCanvasContext } from './editor-canvas-context.js'

type EditorCanvasProps = Omit<
  ComponentProps<typeof InfiniteCanvas>,
  'onTransformStart' | 'onTransformEnd' | 'onScaleChange' | 'ref'
> & {
  /** Ignores canvas keyboard shortcuts, e.g. while a preview overlay covers the canvas. */
  suspendKeyBindings?: boolean
}

/**
 * Wraps InfiniteCanvas, wiring it to the editor store for transform state,
 * ref tracking, and canvas controls.
 *
 * Must be rendered inside an `<EditorCanvasProvider>`.
 */
export const EditorCanvas = memo(function EditorCanvas({
  children,
  suspendKeyBindings = false,
  ...canvasProps
}: EditorCanvasProps) {
  const { store, canvasRef } = useEditorCanvasContext()
  const instanceId = useEditorInstanceId()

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

  const isKeyBindingTarget = useCallback(
    () => !suspendKeyBindings && isEditorInstanceActive(instanceId),
    [suspendKeyBindings, instanceId],
  )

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
    isActive: isKeyBindingTarget,
    isAuxiliaryCanvasElement: isCanvasOverlayElement,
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
