'use client'

import React, {
  createContext,
  useContext,
  useRef,
  useState,
  useCallback,
  useEffect,
  useMemo,
  forwardRef,
  useImperativeHandle,
} from 'react'
import { IFrame } from '@/components/cms/IFrameTest'
import { getDomMatrix } from '@/lib/math/transform'
import InfiniteCanvas, {
  InfiniteCanvasRef,
} from '@/lib/components/ui/canvas/infinite-canvas'

// =============================================================================
// TYPES
// =============================================================================

interface OverlayRect {
  top: number
  left: number
  width: number
  height: number
}

type DropPosition = 'before' | 'after' | 'inside'
type LayoutDirection = 'horizontal' | 'vertical'

interface DropTarget {
  iframeId: string
  nodeId: string
  position: DropPosition
  direction: LayoutDirection
  rect: OverlayRect // Screen coordinates
}

interface HoveredElement {
  iframeId: string
  nodeId: string
  rect: OverlayRect // Screen coordinates
  element: Element
}

interface RegisteredIframe {
  id: string
  iframeRef: React.RefObject<HTMLIFrameElement | null>
}

interface ElementAtPointResult {
  iframeId: string
  element: Element
  nodeId: string
  rect: OverlayRect // Screen coordinates
}

// =============================================================================
// CONTEXT
// =============================================================================

interface EditorContextValue {
  // Transform
  transformedElementRef: React.RefObject<HTMLElement | null>
  screenToLocal: (screenX: number, screenY: number) => { x: number; y: number }
  getScale: () => number

  // Canvas transform state
  isCanvasTransforming: boolean
  setIsCanvasTransforming: (transforming: boolean) => void
  recalculateOverlayPositions: () => void

  // Iframe registry
  registerIframe: (iframe: RegisteredIframe) => void
  unregisterIframe: (id: string) => void
  getIframes: () => Map<string, RegisteredIframe>

  // State
  hoveredNodeId: string | null
  hoveredIframeId: string | null
  hoveredRect: OverlayRect | null
  setHovered: (hovered: HoveredElement | null) => void

  selectedNodeId: string | null
  selectedIframeId: string | null
  selectedRect: OverlayRect | null
  setSelected: (
    iframeId: string | null,
    nodeId: string | null,
    rect: OverlayRect | null,
  ) => void

  isDragging: boolean
  draggedNodeId: string | null
  draggedIframeId: string | null
  setDragState: (
    dragging: boolean,
    iframeId: string | null,
    nodeId: string | null,
  ) => void

  dropTarget: DropTarget | null
  setDropTarget: (target: DropTarget | null) => void

  // Refs for drag
  hoveredRef: React.RefObject<HoveredElement | null>
  dragPreviewRef: React.RefObject<HTMLElement | null>

  // Logging
  log: (msg: string) => void
  logs: string[]
}

const EditorContext = createContext<EditorContextValue | null>(null)

function useEditorContext() {
  const ctx = useContext(EditorContext)
  if (!ctx)
    throw new Error('useEditorContext must be used within EditorProvider')
  return ctx
}

// =============================================================================
// EDITOR PROVIDER
// =============================================================================

interface EditorProviderProps {
  children: React.ReactNode
  transformedElementRef: React.RefObject<HTMLElement | null>
}

export interface EditorProviderRef {
  setIsCanvasTransforming: (transforming: boolean) => void
  recalculateOverlayPositions: () => void
}

const EditorProvider = forwardRef<EditorProviderRef, EditorProviderProps>(
  function EditorProvider({ children, transformedElementRef }, ref) {
    // Iframe registry
    const iframesRef = useRef<Map<string, RegisteredIframe>>(new Map())
    // Canvas transform state
    const [isCanvasTransforming, setIsCanvasTransforming] = useState(false)

    // State
    const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null)
    const [hoveredIframeId, setHoveredIframeId] = useState<string | null>(null)
    const [hoveredRect, setHoveredRect] = useState<OverlayRect | null>(null)

    const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
    const [selectedIframeId, setSelectedIframeId] = useState<string | null>(
      null,
    )
    const [selectedRect, setSelectedRect] = useState<OverlayRect | null>(null)

    const [isDragging, setIsDragging] = useState(false)
    const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null)
    const [draggedIframeId, setDraggedIframeId] = useState<string | null>(null)

    const [dropTarget, setDropTarget] = useState<DropTarget | null>(null)

    // Refs
    const hoveredRef = useRef<HoveredElement | null>(null)
    const dragPreviewRef = useRef<HTMLElement | null>(null)

    // Logging
    const [logs, setLogs] = useState<string[]>([])
    const log = useCallback((msg: string) => {
      setLogs((prev) => [...prev.slice(-4), msg])
    }, [])

    // Transform utilities
    const getInverseMatrix = useCallback(() => {
      if (!transformedElementRef.current) return null
      const matrix = getDomMatrix(transformedElementRef.current)
      return matrix.inverse()
    }, [transformedElementRef])

    const screenToLocal = useCallback(
      (screenX: number, screenY: number): { x: number; y: number } => {
        const inverseMatrix = getInverseMatrix()
        if (!inverseMatrix) return { x: screenX, y: screenY }

        const transformedEl = transformedElementRef.current
        if (!transformedEl) return { x: screenX, y: screenY }

        const parent = transformedEl.parentElement
        if (!parent) return { x: screenX, y: screenY }

        const parentRect = parent.getBoundingClientRect()
        const relativeX = screenX - parentRect.left
        const relativeY = screenY - parentRect.top

        const point = new DOMPoint(relativeX, relativeY)
        const transformedPoint = point.matrixTransform(inverseMatrix)

        return { x: transformedPoint.x, y: transformedPoint.y }
      },
      [getInverseMatrix, transformedElementRef],
    )

    const getScale = useCallback(() => {
      if (!transformedElementRef.current) return 1
      const matrix = getDomMatrix(transformedElementRef.current)
      return matrix.a
    }, [transformedElementRef])

    // Iframe registry methods
    const registerIframe = useCallback((iframe: RegisteredIframe) => {
      iframesRef.current.set(iframe.id, iframe)
    }, [])

    const unregisterIframe = useCallback((id: string) => {
      iframesRef.current.delete(id)
    }, [])

    const getIframes = useCallback(() => {
      return iframesRef.current
    }, [])

    // State setters
    const setHovered = useCallback((hovered: HoveredElement | null) => {
      if (hovered) {
        setHoveredNodeId(hovered.nodeId)
        setHoveredIframeId(hovered.iframeId)
        setHoveredRect(hovered.rect)
        hoveredRef.current = hovered
      } else {
        setHoveredNodeId(null)
        setHoveredIframeId(null)
        setHoveredRect(null)
        hoveredRef.current = null
      }
    }, [])

    const setSelected = useCallback(
      (
        iframeId: string | null,
        nodeId: string | null,
        rect: OverlayRect | null,
      ) => {
        setSelectedIframeId(iframeId)
        setSelectedNodeId(nodeId)
        setSelectedRect(rect)
      },
      [],
    )

    const setDragState = useCallback(
      (dragging: boolean, iframeId: string | null, nodeId: string | null) => {
        setIsDragging(dragging)
        setDraggedIframeId(iframeId)
        setDraggedNodeId(nodeId)
      },
      [],
    )

    // Helper to calculate screen rect for an element
    const calculateScreenRect = useCallback(
      (iframeId: string, nodeId: string): OverlayRect | null => {
        const iframe = iframesRef.current.get(iframeId)
        if (!iframe?.iframeRef.current?.contentWindow) return null

        const element =
          iframe.iframeRef.current.contentWindow.document.querySelector(
            `[data-node-id="${nodeId}"]`,
          )
        if (!element) return null

        const iframeRect = iframe.iframeRef.current.getBoundingClientRect()
        const elementRectInIframe = element.getBoundingClientRect()
        const scale = getScale()

        return {
          top: iframeRect.top + elementRectInIframe.top * scale,
          left: iframeRect.left + elementRectInIframe.left * scale,
          width: elementRectInIframe.width * scale,
          height: elementRectInIframe.height * scale,
        }
      },
      [getScale],
    )

    // Recalculate overlay positions
    const recalculateOverlayPositions = useCallback(() => {
      // Recalculate hovered element position
      if (hoveredNodeId && hoveredIframeId) {
        const rect = calculateScreenRect(hoveredIframeId, hoveredNodeId)
        if (rect) {
          setHoveredRect(rect)
          if (hoveredRef.current) {
            hoveredRef.current.rect = rect
          }
        }
      }

      // Recalculate selected element position
      if (selectedNodeId && selectedIframeId) {
        const rect = calculateScreenRect(selectedIframeId, selectedNodeId)
        if (rect) {
          setSelectedRect(rect)
        }
      }
    }, [
      hoveredNodeId,
      hoveredIframeId,
      selectedNodeId,
      selectedIframeId,
      calculateScreenRect,
    ])

    // Expose methods via ref
    useImperativeHandle(
      ref,
      () => ({
        setIsCanvasTransforming,
        recalculateOverlayPositions,
      }),
      [recalculateOverlayPositions],
    )

    const value = useMemo<EditorContextValue>(
      () => ({
        isCanvasTransforming,
        setIsCanvasTransforming,
        recalculateOverlayPositions,
        transformedElementRef,
        screenToLocal,
        getScale,
        registerIframe,
        unregisterIframe,
        getIframes,
        hoveredNodeId,
        hoveredIframeId,
        hoveredRect,
        setHovered,
        selectedNodeId,
        selectedIframeId,
        selectedRect,
        setSelected,
        isDragging,
        draggedNodeId,
        draggedIframeId,
        setDragState,
        dropTarget,
        setDropTarget,
        hoveredRef,
        dragPreviewRef,
        log,
        logs,
      }),
      [
        isCanvasTransforming,
        recalculateOverlayPositions,
        transformedElementRef,
        screenToLocal,
        getScale,
        registerIframe,
        unregisterIframe,
        getIframes,
        hoveredNodeId,
        hoveredIframeId,
        hoveredRect,
        setHovered,
        selectedNodeId,
        selectedIframeId,
        selectedRect,
        setSelected,
        isDragging,
        draggedNodeId,
        draggedIframeId,
        setDragState,
        dropTarget,
        log,
        logs,
      ],
    )

    return (
      <EditorContext.Provider value={value}>{children}</EditorContext.Provider>
    )
  },
)

// =============================================================================
// SIBLING-BASED LAYOUT DETECTION
// =============================================================================

function getSiblingDirection(element: Element): LayoutDirection {
  const rect = element.getBoundingClientRect()

  const prevSibling = element.previousElementSibling
  if (prevSibling) {
    const prevRect = prevSibling.getBoundingClientRect()
    const verticalOverlap = Math.max(
      0,
      Math.min(rect.bottom, prevRect.bottom) - Math.max(rect.top, prevRect.top),
    )
    const horizontalOverlap = Math.max(
      0,
      Math.min(rect.right, prevRect.right) - Math.max(rect.left, prevRect.left),
    )

    if (
      verticalOverlap > Math.min(rect.height, prevRect.height) * 0.5 &&
      prevRect.right <= rect.left + 5
    ) {
      return 'horizontal'
    }
    if (
      horizontalOverlap > Math.min(rect.width, prevRect.width) * 0.5 &&
      prevRect.bottom <= rect.top + 5
    ) {
      return 'vertical'
    }
  }

  const nextSibling = element.nextElementSibling
  if (nextSibling) {
    const nextRect = nextSibling.getBoundingClientRect()
    const verticalOverlap = Math.max(
      0,
      Math.min(rect.bottom, nextRect.bottom) - Math.max(rect.top, nextRect.top),
    )
    const horizontalOverlap = Math.max(
      0,
      Math.min(rect.right, nextRect.right) - Math.max(rect.left, nextRect.left),
    )

    if (
      verticalOverlap > Math.min(rect.height, nextRect.height) * 0.5 &&
      rect.right <= nextRect.left + 5
    ) {
      return 'horizontal'
    }
    if (
      horizontalOverlap > Math.min(rect.width, nextRect.width) * 0.5 &&
      rect.bottom <= nextRect.top + 5
    ) {
      return 'vertical'
    }
  }

  return 'vertical'
}

// =============================================================================
// OVERLAY COMPONENTS
// =============================================================================

function SelectionOverlay({
  rect,
  color,
  label,
  isDragging,
}: {
  rect: OverlayRect
  color: string
  label?: string
  isDragging?: boolean
}) {
  return (
    <div
      style={{
        position: 'fixed',
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
        outline: `2px solid ${color}`,
        pointerEvents: 'none',
        boxSizing: 'border-box',
        opacity: isDragging ? 0.5 : 1,
        zIndex: 1001,
      }}
    >
      {label && (
        <span
          style={{
            position: 'absolute',
            top: -20,
            left: 0,
            background: color,
            color: 'white',
            fontSize: '11px',
            padding: '2px 6px',
            borderRadius: '3px',
            whiteSpace: 'nowrap',
          }}
        >
          {label}
        </span>
      )}
    </div>
  )
}

function DropIndicator({ target }: { target: DropTarget }) {
  const { rect, position, direction } = target

  if (position === 'inside') {
    return (
      <div
        style={{
          position: 'fixed',
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height,
          background: 'rgba(59, 130, 246, 0.1)',
          border: '2px dashed #3b82f6',
          borderRadius: '4px',
          pointerEvents: 'none',
          boxSizing: 'border-box',
          zIndex: 1001,
        }}
      />
    )
  }

  const lineThickness = 4
  const lineStyle: React.CSSProperties = {
    position: 'fixed',
    background: '#3b82f6',
    borderRadius: '2px',
    pointerEvents: 'none',
    zIndex: 1001,
  }

  if (direction === 'horizontal') {
    return (
      <div
        style={{
          ...lineStyle,
          top: rect.top,
          left:
            position === 'before'
              ? rect.left - lineThickness / 2
              : rect.left + rect.width - lineThickness / 2,
          width: lineThickness,
          height: rect.height,
        }}
      />
    )
  }

  return (
    <div
      style={{
        ...lineStyle,
        top:
          position === 'before'
            ? rect.top - lineThickness / 2
            : rect.top + rect.height - lineThickness / 2,
        left: rect.left,
        width: rect.width,
        height: lineThickness,
      }}
    />
  )
}

// =============================================================================
// DRAG PREVIEW
// =============================================================================

function createDragPreview(element: Element, scale: number): HTMLElement {
  const rect = element.getBoundingClientRect()
  const clone = element.cloneNode(true) as HTMLElement

  clone.style.width = `${rect.width}px`
  clone.style.height = `${rect.height}px`
  clone.style.transform = 'none'

  const container = document.createElement('div')
  container.style.cssText = `
    position: fixed;
    left: -99999px;
    top: -99999px;
    z-index: 9999;
    pointer-events: none;
    background: transparent;
  `

  container.appendChild(clone)
  document.body.appendChild(container)

  return container
}

// =============================================================================
// EDITOR EVENT LAYER (inside canvas - handles events)
// =============================================================================

function EditorEventLayer() {
  const ctx = useEditorContext()
  const {
    screenToLocal,
    getScale,
    getIframes,
    hoveredNodeId,
    setHovered,
    setSelected,
    isDragging,
    draggedNodeId,
    draggedIframeId,
    setDragState,
    setDropTarget,
    hoveredRef,
    dragPreviewRef,
    log,
  } = ctx

  // Get element at point across all iframes
  const getElementAtPoint = useCallback(
    (clientX: number, clientY: number): ElementAtPointResult | null => {
      const iframes = getIframes()
      const scale = getScale()

      for (const { id, iframeRef } of iframes.values()) {
        const iframe = iframeRef.current
        if (!iframe?.contentWindow) continue

        const iframeRect = iframe.getBoundingClientRect()

        if (
          clientX < iframeRect.left ||
          clientX > iframeRect.right ||
          clientY < iframeRect.top ||
          clientY > iframeRect.bottom
        ) {
          continue
        }

        const localCoords = screenToLocal(clientX, clientY)
        const iframeLocalPos = screenToLocal(iframeRect.left, iframeRect.top)

        const iframeX = localCoords.x - iframeLocalPos.x
        const iframeY = localCoords.y - iframeLocalPos.y

        const iframeWidth = iframeRect.width / scale
        const iframeHeight = iframeRect.height / scale

        if (
          iframeX < 0 ||
          iframeY < 0 ||
          iframeX > iframeWidth ||
          iframeY > iframeHeight
        ) {
          continue
        }

        const element = iframe.contentWindow.document.elementFromPoint(
          iframeX,
          iframeY,
        )
        if (!element) continue

        const nodeElement = element.closest('[data-node-id]')
        if (!nodeElement) continue

        const nodeId = nodeElement.getAttribute('data-node-id')
        if (!nodeId) continue

        // Get element rect relative to iframe viewport (unscaled coordinates)
        const elementRectInIframe = nodeElement.getBoundingClientRect()

        // Convert to screen coordinates:
        // The iframe content is rendered at the canvas scale, so we need to:
        // 1. Take the element's position within the iframe (unscaled)
        // 2. Scale it by the canvas scale
        // 3. Add the iframe's screen position
        const screenRect: OverlayRect = {
          top: iframeRect.top + elementRectInIframe.top * scale,
          left: iframeRect.left + elementRectInIframe.left * scale,
          width: elementRectInIframe.width * scale,
          height: elementRectInIframe.height * scale,
        }

        return {
          iframeId: id,
          element: nodeElement,
          nodeId,
          rect: screenRect,
        }
      }

      return null
    },
    [getIframes, getScale, screenToLocal],
  )

  const getDropInfo = useCallback(
    (
      clientX: number,
      clientY: number,
      element: Element,
      rect: OverlayRect,
      acceptsChildren: boolean,
    ): { position: DropPosition; direction: LayoutDirection } => {
      const direction = getSiblingDirection(element)

      if (direction === 'horizontal') {
        const relativeX = clientX - rect.left
        const threshold = rect.width * 0.3

        if (acceptsChildren) {
          if (relativeX < threshold) return { position: 'before', direction }
          if (relativeX > rect.width - threshold)
            return { position: 'after', direction }
          return { position: 'inside', direction }
        }

        return {
          position: relativeX < rect.width / 2 ? 'before' : 'after',
          direction,
        }
      }

      const relativeY = clientY - rect.top
      const threshold = rect.height * 0.3

      if (acceptsChildren) {
        if (relativeY < threshold) return { position: 'before', direction }
        if (relativeY > rect.height - threshold)
          return { position: 'after', direction }
        return { position: 'inside', direction }
      }

      return {
        position: relativeY < rect.height / 2 ? 'before' : 'after',
        direction,
      }
    },
    [],
  )

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (isDragging) return

      const result = getElementAtPoint(e.clientX, e.clientY)
      if (result) {
        setHovered({
          iframeId: result.iframeId,
          nodeId: result.nodeId,
          rect: result.rect,
          element: result.element,
        })
      } else {
        setHovered(null)
      }
    },
    [getElementAtPoint, isDragging, setHovered],
  )

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      const result = getElementAtPoint(e.clientX, e.clientY)
      if (result) {
        setHovered({
          iframeId: result.iframeId,
          nodeId: result.nodeId,
          rect: result.rect,
          element: result.element,
        })
      }
    },
    [getElementAtPoint, setHovered],
  )

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      if (isDragging) return

      const result = getElementAtPoint(e.clientX, e.clientY)
      if (result) {
        setSelected(result.iframeId, result.nodeId, result.rect)
      } else {
        setSelected(null, null, null)
      }
    },
    [getElementAtPoint, isDragging, setSelected],
  )

  const handlePointerLeave = useCallback(() => {
    if (!isDragging) {
      setHovered(null)
    }
  }, [isDragging, setHovered])

  const handleDragStart = useCallback(
    (e: React.DragEvent) => {
      const hovered = hoveredRef.current
      if (!hovered) {
        e.preventDefault()
        return
      }

      const scale = getScale()
      const preview = createDragPreview(hovered.element, scale)
      dragPreviewRef.current = preview
      e.dataTransfer.setDragImage(preview, 0, 0)
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', hovered.nodeId)

      setDragState(true, hovered.iframeId, hovered.nodeId)
      setSelected(hovered.iframeId, hovered.nodeId, hovered.rect)
      setHovered(null)

      log(`Drag started: ${hovered.nodeId}`)
    },
    [
      hoveredRef,
      dragPreviewRef,
      getScale,
      setDragState,
      setSelected,
      setHovered,
      log,
    ],
  )

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'move'

      const result = getElementAtPoint(e.clientX, e.clientY)
      if (!result || !draggedIframeId) {
        setDropTarget(null)
        return
      }

      if (
        result.iframeId === draggedIframeId &&
        result.nodeId === draggedNodeId
      ) {
        setDropTarget(null)
        return
      }

      const iframes = getIframes()
      const draggedIframe = iframes.get(draggedIframeId)
      if (draggedIframe?.iframeRef.current?.contentWindow) {
        const draggedEl =
          draggedIframe.iframeRef.current.contentWindow.document.querySelector(
            `[data-node-id="${draggedNodeId}"]`,
          )
        if (draggedEl?.contains(result.element)) {
          setDropTarget(null)
          return
        }
      }

      const acceptsChildren =
        result.element.getAttribute('data-accepts-children') === 'true'
      const { position, direction } = getDropInfo(
        e.clientX,
        e.clientY,
        result.element,
        result.rect,
        acceptsChildren,
      )

      setDropTarget({
        iframeId: result.iframeId,
        nodeId: result.nodeId,
        position,
        direction,
        rect: result.rect,
      })
    },
    [
      getElementAtPoint,
      draggedIframeId,
      draggedNodeId,
      getIframes,
      getDropInfo,
      setDropTarget,
    ],
  )

  const handleDragEnd = useCallback(() => {
    if (dragPreviewRef.current) {
      dragPreviewRef.current.remove()
      dragPreviewRef.current = null
    }

    setDragState(false, null, null)
    setDropTarget(null)
  }, [dragPreviewRef, setDragState, setDropTarget])

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 10,
        cursor: isDragging ? 'grabbing' : hoveredNodeId ? 'grab' : 'default',
        touchAction: 'none',
      }}
      draggable={!!hoveredNodeId}
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerLeave={handlePointerLeave}
      onClick={handleClick}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDrop={handleDragEnd}
    />
  )
}

// =============================================================================
// EDITOR VISUAL OVERLAY (outside canvas - renders selection/drop indicators)
// =============================================================================

function EditorVisualOverlay() {
  const {
    hoveredNodeId,
    hoveredRect,
    selectedNodeId,
    selectedRect,
    isDragging,
    dropTarget,
    getScale,
    logs,
    hoveredIframeId,
    selectedIframeId,
    draggedNodeId,
    draggedIframeId,
    isCanvasTransforming,
  } = useEditorContext()

  const scale = getScale()

  // Hide overlays during canvas transform
  const showOverlays = !isCanvasTransforming

  return (
    <>
      {/* Debug info */}
      <div
        style={{
          position: 'fixed',
          top: 10,
          left: 10,
          zIndex: 1000,
          background: 'white',
          padding: '12px',
          borderRadius: '8px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
          fontSize: '12px',
          color: '#666',
          maxWidth: '300px',
        }}
      >
        <div style={{ fontWeight: 'bold', marginBottom: '8px' }}>
          Editor POC
        </div>
        <div>
          Hovered: {hoveredNodeId ?? 'none'} ({hoveredIframeId ?? '-'})
        </div>
        <div>
          Selected: {selectedNodeId ?? 'none'} ({selectedIframeId ?? '-'})
        </div>
        <div>
          Dragging:{' '}
          {isDragging ? `${draggedNodeId} (${draggedIframeId})` : 'no'}
        </div>
        <div>Scale: {scale.toFixed(2)}</div>
        <div>
          Drop:{' '}
          {dropTarget
            ? `${dropTarget.position} "${dropTarget.nodeId}"`
            : 'none'}
        </div>
        <div
          style={{
            marginTop: '8px',
            padding: '4px',
            background: '#f5f5f5',
            borderRadius: '4px',
            fontFamily: 'monospace',
            fontSize: '10px',
            maxHeight: '60px',
            overflow: 'auto',
          }}
        >
          {logs.map((l, i) => (
            <div key={i}>{l}</div>
          ))}
        </div>
      </div>

      {/* Hover overlay */}
      {showOverlays &&
        hoveredRect &&
        hoveredNodeId !== selectedNodeId &&
        !isDragging && (
          <SelectionOverlay
            rect={hoveredRect}
            color="#3b82f6"
            label={hoveredNodeId ?? undefined}
          />
        )}

      {/* Selection overlay */}
      {showOverlays && selectedRect && (
        <SelectionOverlay
          rect={selectedRect}
          color="#22c55e"
          label={selectedNodeId ?? undefined}
          isDragging={isDragging}
        />
      )}

      {/* Drop indicator */}
      {showOverlays && dropTarget && <DropIndicator target={dropTarget} />}
    </>
  )
}

// =============================================================================
// EDITOR IFRAME
// =============================================================================

interface EditorIframeProps {
  id: string
  children: React.ReactNode
  style?: React.CSSProperties
  className?: string
}

function EditorIframe({ id, children, style, className }: EditorIframeProps) {
  const { registerIframe, unregisterIframe } = useEditorContext()
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [iframeReady, setIframeReady] = useState(false)

  // Register iframe on mount
  useEffect(() => {
    registerIframe({ id, iframeRef })
    return () => unregisterIframe(id)
  }, [id, registerIframe, unregisterIframe])

  // Handle iframe load
  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe) return

    const handleLoad = () => {
      if (iframe.contentWindow?.document) {
        setIframeReady(true)
      }
    }

    if (iframe.contentWindow?.document.readyState === 'complete') {
      handleLoad()
    } else {
      iframe.addEventListener('load', handleLoad)
      return () => iframe.removeEventListener('load', handleLoad)
    }
  }, [])

  // Auto-resize iframe
  useEffect(() => {
    if (!iframeReady || !iframeRef.current?.contentWindow) return

    const iframe = iframeRef.current
    const iframeDoc = iframe?.contentWindow?.document

    const resizeObserver = new ResizeObserver(() => {
      if (iframeDoc?.body && containerRef.current) {
        const height = iframeDoc.body.scrollHeight
        iframe.style.height = `${height}px`
        containerRef.current.style.height = `${height}px`
      }
    })
    if (iframeDoc?.body) {
      resizeObserver.observe(iframeDoc.body)
    }
    return () => resizeObserver.disconnect()
  }, [iframeReady])

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        border: '1px solid #ccc',
        borderRadius: '8px',
        minHeight: '200px',
        overflow: 'hidden',
        ...style,
      }}
    >
      <IFrame
        ref={iframeRef}
        style={{
          width: '100%',
          pointerEvents: 'none',
        }}
      >
        {children}
      </IFrame>
    </div>
  )
}

// =============================================================================
// MOCK PAGE CONTENT (for testing)
// =============================================================================

function MockHeadline({ nodeId }: { nodeId: string }) {
  return (
    <h1
      data-node-id={nodeId}
      data-node-type="headline"
      style={{ margin: 0, padding: '16px', fontSize: '2rem' }}
    >
      Welcome to My Page
    </h1>
  )
}

function MockCard({
  nodeId,
  children,
}: {
  nodeId: string
  children?: React.ReactNode
}) {
  return (
    <div
      data-node-id={nodeId}
      data-node-type="card"
      data-accepts-children="true"
      style={{
        padding: '16px',
        border: '1px solid #ddd',
        borderRadius: '8px',
        background: '#fafafa',
      }}
    >
      {children}
    </div>
  )
}

function MockText({ nodeId, children }: { nodeId: string; children: string }) {
  return (
    <p data-node-id={nodeId} data-node-type="text" style={{ margin: 0 }}>
      {children}
    </p>
  )
}

function MockGrid({
  nodeId,
  children,
}: {
  nodeId: string
  children?: React.ReactNode
}) {
  return (
    <div
      data-node-id={nodeId}
      data-node-type="grid"
      data-accepts-children="true"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(2, 1fr)',
        gap: '16px',
        padding: '16px',
      }}
    >
      {children}
    </div>
  )
}

function MockRow({
  nodeId,
  children,
}: {
  nodeId: string
  children?: React.ReactNode
}) {
  return (
    <div
      data-node-id={nodeId}
      data-node-type="row"
      data-accepts-children="true"
      style={{
        display: 'flex',
        flexDirection: 'row',
        gap: '16px',
        padding: '16px',
      }}
    >
      {children}
    </div>
  )
}

function PageContent1() {
  return (
    <div
      data-node-id="root-1"
      data-node-type="root"
      data-accepts-children="true"
      style={{ fontFamily: 'system-ui, sans-serif' }}
    >
      <MockHeadline nodeId="headline-1" />
      <MockRow nodeId="row-1">
        <MockCard nodeId="card-row-1">
          <MockText nodeId="text-row-1">Row card 1</MockText>
        </MockCard>
        <MockCard nodeId="card-row-2">
          <MockText nodeId="text-row-2">Row card 2</MockText>
        </MockCard>
      </MockRow>
      <MockGrid nodeId="grid-1">
        <MockCard nodeId="card-1">
          <MockText nodeId="text-1">First card</MockText>
        </MockCard>
        <MockCard nodeId="card-2">
          <MockText nodeId="text-2">Second card</MockText>
        </MockCard>
      </MockGrid>
    </div>
  )
}

function PageContent2() {
  return (
    <div
      data-node-id="root-2"
      data-node-type="root"
      data-accepts-children="true"
      style={{ fontFamily: 'system-ui, sans-serif' }}
    >
      <MockHeadline nodeId="headline-2" />
      <MockCard nodeId="card-a">
        <MockText nodeId="text-a">Card A content</MockText>
      </MockCard>
      <MockCard nodeId="card-b">
        <MockText nodeId="text-b">Card B content</MockText>
      </MockCard>
    </div>
  )
}

// =============================================================================
// WRAPPED COMPONENT (main export)
// =============================================================================

export default function Wrapped() {
  const canvasRef = useRef<InfiniteCanvasRef>(null)
  const editorRef = useRef<EditorProviderRef>(null)

  const handleTransformStart = useCallback(() => {
    editorRef.current?.setIsCanvasTransforming(true)
  }, [])

  const handleTransformEnd = useCallback(() => {
    editorRef.current?.setIsCanvasTransforming(false)
    editorRef.current?.recalculateOverlayPositions()
  }, [])

  return (
    <EditorProvider
      ref={editorRef}
      transformedElementRef={{
        get current() {
          return canvasRef.current?.contentElement ?? null
        },
      }}
    >
      {/* Visual overlays - OUTSIDE canvas (don't scale with zoom) */}
      <EditorVisualOverlay />

      <InfiniteCanvas
        ref={canvasRef}
        onTransformStart={handleTransformStart}
        onTransformEnd={handleTransformEnd}
      >
        {/* Event layer - INSIDE canvas (doesn't block zoom/pan) */}
        <EditorEventLayer />

        <div style={{ display: 'flex', gap: 32, padding: 32 }}>
          <EditorIframe id="page-1" style={{ width: 600 }}>
            <PageContent1 />
          </EditorIframe>

          <EditorIframe id="page-2" style={{ width: 400 }}>
            <PageContent2 />
          </EditorIframe>
        </div>
      </InfiniteCanvas>
    </EditorProvider>
  )
}
