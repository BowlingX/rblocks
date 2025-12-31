'use client'

import React, { useEffect, useRef, useState, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { IFrame } from '@/components/cms/IFrameTest'

// =============================================================================
// MOCK COMPONENTS (rendered inside iframe)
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

// The component tree rendered inside the iframe
function PageContent() {
  return (
    <div
      data-node-id="root"
      data-node-type="root"
      data-accepts-children="true"
      style={{ fontFamily: 'system-ui, sans-serif' }}
    >
      <MockHeadline nodeId="headline-1" />
      <MockGrid nodeId="grid-1">
        <MockCard nodeId="card-1">
          <MockText nodeId="text-1">
            This is the first card with some text content.
          </MockText>
        </MockCard>
        <MockCard nodeId="card-2">
          <MockText nodeId="text-2">This is the second card.</MockText>
        </MockCard>
        <MockCard nodeId="card-3">
          <MockText nodeId="text-3">Third card here!</MockText>
        </MockCard>
        <MockCard nodeId="card-4">
          <MockText nodeId="text-4">And a fourth one.</MockText>
        </MockCard>
      </MockGrid>
    </div>
  )
}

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

interface DropTarget {
  nodeId: string
  position: DropPosition
  rect: OverlayRect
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
        position: 'absolute',
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
        outline: `2px solid ${color}`,
        pointerEvents: 'none',
        boxSizing: 'border-box',
        opacity: isDragging ? 0.5 : 1,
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

function DropIndicator({
  target,
  containerRect,
}: {
  target: DropTarget
  containerRect: OverlayRect
}) {
  const { rect, position } = target

  if (position === 'inside') {
    return (
      <div
        style={{
          position: 'absolute',
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height,
          background: 'rgba(59, 130, 246, 0.1)',
          border: '2px dashed #3b82f6',
          borderRadius: '4px',
          pointerEvents: 'none',
          boxSizing: 'border-box',
        }}
      />
    )
  }

  // Line indicator for before/after
  const isVertical = rect.width > rect.height * 2 // Heuristic: wide elements get horizontal lines

  const lineStyle: React.CSSProperties = {
    position: 'absolute',
    background: '#3b82f6',
    borderRadius: '2px',
    pointerEvents: 'none',
  }

  if (position === 'before') {
    return (
      <div
        style={{
          ...lineStyle,
          top: rect.top - 2,
          left: rect.left,
          width: rect.width,
          height: 4,
        }}
      />
    )
  }

  // after
  return (
    <div
      style={{
        ...lineStyle,
        top: rect.top + rect.height - 2,
        left: rect.left,
        width: rect.width,
        height: 4,
      }}
    />
  )
}

// =============================================================================
// DRAG PREVIEW GENERATION
// =============================================================================

function createDragPreview(element: Element, iframeDoc: Document): HTMLElement {
  const rect = element.getBoundingClientRect()

  // Clone the actual DOM node
  const clone = element.cloneNode(true) as HTMLElement

  clone.style.width = `${rect.width}px`
  clone.style.height = `${rect.height}px`

  // Create a container to hold the clone with proper styling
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
// MAIN POC COMPONENT
// =============================================================================

export function IframeEditorPOC() {
  const containerRef = useRef<HTMLDivElement>(null)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null)
  const [iframeReady, setIframeReady] = useState(false)

  // Interaction state
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null)
  const [hoveredRect, setHoveredRect] = useState<OverlayRect | null>(null)
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [selectedRect, setSelectedRect] = useState<OverlayRect | null>(null)

  // Drag state
  const [isDragging, setIsDragging] = useState(false)
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null)
  const dragPreviewRef = useRef<HTMLElement | null>(null)
  // Store hovered element info for drag start (refs to avoid stale closure)
  const hoveredRef = useRef<{
    nodeId: string
    rect: OverlayRect
    element: Element
  } | null>(null)

  // Log for debugging
  const [logs, setLogs] = useState<string[]>([])
  const log = useCallback((msg: string) => {
    setLogs((prev) => [...prev.slice(-4), msg])
  }, [])

  // Initialize iframe mount point
  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe) return

    const handleLoad = () => {
      const doc = iframe.contentWindow?.document
      if (doc) {
        setMountNode(doc.body)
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

    const iframeDoc = iframeRef.current.contentWindow.document
    const resizeObserver = new ResizeObserver(() => {
      if (iframeRef.current && iframeDoc.body) {
        const height = iframeDoc.body.scrollHeight
        if (iframeRef.current.parentElement) {
          iframeRef.current.style.height = `${height}px`
          iframeRef.current.parentElement.style.height = `${height}px`
        }
      }
    })

    resizeObserver.observe(iframeDoc.body)
    return () => resizeObserver.disconnect()
  }, [iframeReady])

  // Get element at point (shared logic)
  const getElementAtPoint = useCallback((clientX: number, clientY: number) => {
    const iframe = iframeRef.current
    const container = containerRef.current
    if (!iframe?.contentWindow || !container) return null

    const iframeRect = iframe.getBoundingClientRect()

    const iframeX = clientX - iframeRect.left
    const iframeY = clientY - iframeRect.top

    if (
      iframeX < 0 ||
      iframeY < 0 ||
      iframeX > iframeRect.width ||
      iframeY > iframeRect.height
    ) {
      return null
    }

    const element = iframe.contentWindow.document.elementFromPoint(
      iframeX,
      iframeY,
    )
    if (!element) return null

    const nodeElement = element.closest('[data-node-id]')
    if (!nodeElement) return null

    const elementRect = nodeElement.getBoundingClientRect()
    const overlayRect: OverlayRect = {
      top: elementRect.top,
      left: elementRect.left,
      width: elementRect.width,
      height: elementRect.height,
    }

    return { element: nodeElement, rect: overlayRect }
  }, [])

  // Calculate drop position based on mouse position within element
  const getDropPosition = useCallback(
    (
      clientY: number,
      rect: OverlayRect,
      acceptsChildren: boolean,
    ): DropPosition => {
      const relativeY = clientY - rect.top
      const threshold = rect.height * 0.25

      if (acceptsChildren) {
        if (relativeY < threshold) return 'before'
        if (relativeY > rect.height - threshold) return 'after'
        return 'inside'
      }

      return relativeY < rect.height / 2 ? 'before' : 'after'
    },
    [],
  )

  // Mouse move (hover when not dragging)
  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (isDragging) return

      const result = getElementAtPoint(e.clientX, e.clientY)
      if (result) {
        const nodeId = result.element.getAttribute('data-node-id')
        setHoveredNodeId(nodeId)
        setHoveredRect(result.rect)
        hoveredRef.current = nodeId
          ? { nodeId, rect: result.rect, element: result.element }
          : null
      } else {
        setHoveredNodeId(null)
        setHoveredRect(null)
        hoveredRef.current = null
      }
    },
    [getElementAtPoint, isDragging],
  )

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      // Update hovered element on pointer down (important for touch)
      // Touch devices don't have "hover" before tap, so we need to detect on down
      const result = getElementAtPoint(e.clientX, e.clientY)
      if (result) {
        const nodeId = result.element.getAttribute('data-node-id')
        hoveredRef.current = nodeId
          ? { nodeId, rect: result.rect, element: result.element }
          : null
        setHoveredNodeId(nodeId)
        setHoveredRect(result.rect)
      }
    },
    [getElementAtPoint],
  )

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      if (isDragging) return

      const result = getElementAtPoint(e.clientX, e.clientY)
      if (result) {
        setSelectedNodeId(result.element.getAttribute('data-node-id'))
        setSelectedRect(result.rect)
      } else {
        setSelectedNodeId(null)
        setSelectedRect(null)
      }
    },
    [getElementAtPoint, isDragging],
  )

  const handlePointerLeave = useCallback(() => {
    if (!isDragging) {
      setHoveredNodeId(null)
      setHoveredRect(null)
      hoveredRef.current = null
    }
  }, [isDragging])


  // Drag start
  const handleDragStart = useCallback(
    (e: React.DragEvent) => {
      const hovered = hoveredRef.current
      if (!hovered) {
        e.preventDefault()
        return
      }

      const iframe = iframeRef.current
      if (!iframe?.contentWindow) {
        e.preventDefault()
        return
      }

      // Create and set drag preview from hovered element
      const preview = createDragPreview(
        hovered.element,
        iframe.contentWindow.document,
      )
      dragPreviewRef.current = preview
      e.dataTransfer.setDragImage(preview, 0, 0)
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', hovered.nodeId)

      setIsDragging(true)
      setDraggedNodeId(hovered.nodeId)
      // Also select the dragged element
      setSelectedNodeId(hovered.nodeId)
      setSelectedRect(hovered.rect)
      // Clear hover state
      setHoveredNodeId(null)
      setHoveredRect(null)

      log(`Drag started: ${hovered.nodeId}`)
    },
    [log],
  )

  // Drag over (find drop target)
  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'move'

      const result = getElementAtPoint(e.clientX, e.clientY)
      if (!result) {
        setDropTarget(null)
        return
      }

      const nodeId = result.element.getAttribute('data-node-id')
      if (!nodeId || nodeId === draggedNodeId) {
        setDropTarget(null)
        return
      }

      // Check if this element is a child of the dragged element (can't drop into self)
      const iframe = iframeRef.current
      if (iframe?.contentWindow) {
        const draggedEl = iframe.contentWindow.document.querySelector(
          `[data-node-id="${draggedNodeId}"]`,
        )
        if (draggedEl?.contains(result.element)) {
          setDropTarget(null)
          return
        }
      }

      const acceptsChildren =
        result.element.getAttribute('data-accepts-children') === 'true'
      const position = getDropPosition(e.clientY, result.rect, acceptsChildren)

      setDropTarget({
        nodeId,
        position,
        rect: result.rect,
      })
    },
    [getElementAtPoint, draggedNodeId, getDropPosition],
  )

  // Drag end / drop
  const handleDragEnd = useCallback(() => {
    // Cleanup preview
    if (dragPreviewRef.current) {
      dragPreviewRef.current.remove()
      dragPreviewRef.current = null
    }

    if (dropTarget && draggedNodeId) {
      log(
        `Drop: "${draggedNodeId}" → ${dropTarget.position} "${dropTarget.nodeId}"`,
      )
    }

    setIsDragging(false)
    setDraggedNodeId(null)
    setDropTarget(null)
  }, [dropTarget, draggedNodeId, log])

  return (
    <div style={{ padding: '32px' }}>
      <h2 style={{ marginBottom: '16px' }}>Iframe Editor POC — Drag & Drop</h2>

      {/* Instructions */}
      <div style={{ marginBottom: '16px', fontSize: '14px', color: '#666' }}>
        <p style={{ margin: '0 0 8px' }}>
          <strong>Instructions:</strong> Hover over an element and drag directly
          to reorder. Click to select.
        </p>
        <div>Hovered: {hoveredNodeId ?? 'none'}</div>
        <div>Selected: {selectedNodeId ?? 'none'}</div>
        <div>Dragging: {isDragging ? draggedNodeId : 'no'}</div>
        <div>
          Drop target:{' '}
          {dropTarget ? `${dropTarget.position} ${dropTarget.nodeId}` : 'none'}
        </div>
      </div>

      {/* Event log */}
      <div
        style={{
          marginBottom: '16px',
          padding: '8px',
          background: '#f5f5f5',
          borderRadius: '4px',
          fontSize: '12px',
          fontFamily: 'monospace',
          minHeight: '80px',
        }}
      >
        {logs.map((l, i) => (
          <div key={i}>{l}</div>
        ))}
      </div>

      {/* Main container */}
      <div
        style={{
          width: '800px',
          border: '1px solid #ccc',
          borderRadius: '8px',
        }}
      >
        <div
          ref={containerRef}
          style={{
            position: 'relative',
            width: '100%',
          }}
        >
          {/* Iframe */}

          <IFrame style={{ width: '100%', height: '200px' }} ref={iframeRef}>
            <PageContent />
          </IFrame>

          {/* Interaction overlay */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 10,
              cursor: isDragging
                ? 'grabbing'
                : hoveredNodeId
                  ? 'grab'
                  : 'default',
              touchAction: 'none', // Allow pointer events to work properly on touch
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

          {/* Hover overlay */}
          {hoveredRect && hoveredNodeId !== selectedNodeId && !isDragging && (
            <SelectionOverlay
              rect={hoveredRect}
              color="#3b82f6"
              label={hoveredNodeId ?? undefined}
            />
          )}

          {/* Selection overlay */}
          {selectedRect && (
            <SelectionOverlay
              rect={selectedRect}
              color="#22c55e"
              label={selectedNodeId ?? undefined}
              isDragging={isDragging}
            />
          )}

          {/* Drop indicator */}
          {dropTarget && (
            <DropIndicator
              target={dropTarget}
              containerRect={{ top: 0, left: 0, width: 800, height: 500 }}
            />
          )}
        </div>
      </div>
    </div>
  )
}
