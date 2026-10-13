'use client'

import {
  type ComponentProps,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
} from 'react'

import { useStore } from 'zustand'

import { InfiniteCanvas } from '#ui/canvas'
import { useCanvasSpaceHold } from '#ui/canvas/hooks'

import { useEditorStore } from '../editor-store-context.js'
import { isCanvasOverlayElement } from '../utils.js'
import { useEditorCanvasContext } from './editor-canvas-context.js'
import { useCanvasShortcuts } from './use-canvas-shortcuts.js'
import { useKeyBindingGate } from './use-key-binding-gate.js'

type EditorCanvasProps = Omit<
  ComponentProps<typeof InfiniteCanvas>,
  'onTransformStart' | 'onTransformEnd' | 'onScaleChange' | 'ref'
> & {
  /** Ignores canvas keyboard shortcuts, e.g. while a preview overlay covers the canvas. */
  suspendKeyBindings?: boolean
}

function useEditorCanvasProps() {
  const { store, canvasRef, lastCamera } = useEditorCanvasContext()
  const setIsCanvasTransforming = useEditorStore(
    (s) => s.setIsCanvasTransforming,
  )
  const setTransformedElementRef = useEditorStore(
    (s) => s.setTransformedElementRef,
  )
  const setCanvasElement = useEditorStore((s) => s.setCanvasElement)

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

  useLayoutEffect(
    () => () => {
      lastCamera.current = canvasRef.current?.getTransform() ?? null
    },
    [canvasRef, lastCamera],
  )

  const onScaleChange = useCallback(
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

  const onTransformStart = useCallback(() => {
    setIsCanvasTransforming(true)
  }, [setIsCanvasTransforming])

  const onTransformEnd = useCallback(() => {
    setIsCanvasTransforming(false)
  }, [setIsCanvasTransforming])

  return { ref: canvasRef, onTransformStart, onTransformEnd, onScaleChange }
}

function useCanvasKeyBindings(suspendKeyBindings: boolean) {
  const { store, canvasRef } = useEditorCanvasContext()
  const isKeyBindingTarget = useKeyBindingGate(suspendKeyBindings)

  const canvasElementRef = useMemo(
    () => ({
      get current() {
        return canvasRef.current?.canvasElement ?? null
      },
    }),
    [canvasRef],
  )

  const tool = useStore(store, (s) => s.tool)
  const setSpaceDragActive = useStore(store, (s) => s.setSpaceDragActive)

  useCanvasSpaceHold({
    controlsRef: canvasRef,
    tool,
    canvasRef: canvasElementRef,
    isActive: isKeyBindingTarget,
    isAuxiliaryCanvasElement: isCanvasOverlayElement,
    onSpaceHoldChange: setSpaceDragActive,
  })
  useCanvasShortcuts(suspendKeyBindings)
}

/**
 * Wires InfiniteCanvas to the editor store for transform state, ref tracking
 * and canvas controls. Must render inside an `<EditorCanvasProvider>`.
 */
export const EditorCanvas = memo(function EditorCanvas({
  children,
  suspendKeyBindings = false,
  ...canvasProps
}: EditorCanvasProps) {
  const editorCanvasProps = useEditorCanvasProps()
  useCanvasKeyBindings(suspendKeyBindings)

  return (
    <InfiniteCanvas {...editorCanvasProps} {...canvasProps}>
      {children}
    </InfiniteCanvas>
  )
})
