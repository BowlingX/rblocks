'use client'

import React, { useEffect, useRef, useState, useCallback } from 'react'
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

function PageContent() {
  return (
    <div
      data-node-id="root"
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
        <MockCard nodeId="card-row-3">
          <MockText nodeId="text-row-3">Row card 3</MockText>
        </MockCard>
      </MockRow>
      <MockGrid nodeId="grid-1">
        <MockCard nodeId="card-1">
          <MockText nodeId="text-1">First card with some text.</MockText>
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
type LayoutDirection = 'horizontal' | 'vertical'

interface DropTarget {
  nodeId: string
  position: DropPosition
  rect: OverlayRect
  direction: LayoutDirection
}

interface HoveredElement {
  nodeId: string
  rect: OverlayRect
  element: Element
}

// =============================================================================
// SIBLING-BASED LAYOUT DETECTION
// =============================================================================

function getSiblingDirection(element: Element): LayoutDirection {
  const rect = element.getBoundingClientRect()

  // Check previous sibling
  const prevSibling = element.previousElementSibling
  if (prevSibling) {
    const prevRect = prevSibling.getBoundingClientRect()

    // Calculate overlap
    const verticalOverlap = Math.max(
      0,
      Math.min(rect.bottom, prevRect.bottom) - Math.max(rect.top, prevRect.top),
    )
    const horizontalOverlap = Math.max(
      0,
      Math.min(rect.right, prevRect.right) - Math.max(rect.left, prevRect.left),
    )

    // If there's significant vertical overlap and prev is to the left → horizontal
    if (
      verticalOverlap > Math.min(rect.height, prevRect.height) * 0.5 &&
      prevRect.right <= rect.left + 5
    ) {
      return 'horizontal'
    }

    // If there's significant horizontal overlap and prev is above → vertical
    if (
      horizontalOverlap > Math.min(rect.width, prevRect.width) * 0.5 &&
      prevRect.bottom <= rect.top + 5
    ) {
      return 'vertical'
    }
  }

  // Check next sibling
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

    // If there's significant vertical overlap and next is to the right → horizontal
    if (
      verticalOverlap > Math.min(rect.height, nextRect.height) * 0.5 &&
      rect.right <= nextRect.left + 5
    ) {
      return 'horizontal'
    }

    // If there's significant horizontal overlap and next is below → vertical
    if (
      horizontalOverlap > Math.min(rect.width, nextRect.width) * 0.5 &&
      rect.bottom <= nextRect.top + 5
    ) {
      return 'vertical'
    }
  }

  // Default to vertical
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

function DropIndicator({ target }: { target: DropTarget }) {
  const { rect, position, direction } = target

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

  const lineThickness = 4
  const lineStyle: React.CSSProperties = {
    position: 'absolute',
    background: '#3b82f6',
    borderRadius: '2px',
    pointerEvents: 'none',
  }

  if (direction === 'horizontal') {
    // Vertical lines for horizontal layout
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

  // Horizontal lines for vertical layout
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

function createDragPreview(element: Element): HTMLElement {
  const rect = element.getBoundingClientRect()
  const clone = element.cloneNode(true) as HTMLElement

  clone.style.width = `${rect.width}px`
  clone.style.height = `${rect.height}px`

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
// MAIN COMPONENT
// =============================================================================

export function IframeEditorPOC() {
  const containerRef = useRef<HTMLDivElement>(null)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [iframeReady, setIframeReady] = useState(false)

  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null)
  const [hoveredRect, setHoveredRect] = useState<OverlayRect | null>(null)
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [selectedRect, setSelectedRect] = useState<OverlayRect | null>(null)

  const [isDragging, setIsDragging] = useState(false)
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null)
  const dragPreviewRef = useRef<HTMLElement | null>(null)
  const hoveredRef = useRef<HoveredElement | null>(null)

  const [logs, setLogs] = useState<string[]>([])
  const log = useCallback((msg: string) => {
    setLogs((prev) => [...prev.slice(-4), msg])
  }, [])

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

  const toIframeCoords = useCallback((clientX: number, clientY: number) => {
    const iframe = iframeRef.current
    if (!iframe) return null

    const iframeRect = iframe.getBoundingClientRect()
    return {
      x: clientX - iframeRect.left,
      y: clientY - iframeRect.top,
    }
  }, [])

  const getElementAtPoint = useCallback(
    (clientX: number, clientY: number) => {
      const iframe = iframeRef.current
      const container = containerRef.current
      if (!iframe?.contentWindow || !container) return null

      const iframeCoords = toIframeCoords(clientX, clientY)
      if (!iframeCoords) return null

      const { x: iframeX, y: iframeY } = iframeCoords
      const iframeRect = iframe.getBoundingClientRect()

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

      // Return rect in iframe-relative coordinates (matching what elementFromPoint uses)
      return {
        element: nodeElement,
        rect: {
          top: elementRect.top,
          left: elementRect.left,
          width: elementRect.width,
          height: elementRect.height,
        },
      }
    },
    [toIframeCoords],
  )

  const getDropInfo = useCallback(
    (
      clientX: number,
      clientY: number,
      element: Element,
      rect: OverlayRect,
      acceptsChildren: boolean,
    ): { position: DropPosition; direction: LayoutDirection } => {
      // Convert client coords to iframe coords for comparison with rect
      const iframeCoords = toIframeCoords(clientX, clientY)
      if (!iframeCoords) {
        return { position: 'after', direction: 'vertical' }
      }

      const { x: iframeX, y: iframeY } = iframeCoords
      const direction = getSiblingDirection(element)

      // Now compare iframe-relative pointer position with iframe-relative rect
      if (direction === 'horizontal') {
        const relativeX = iframeX - rect.left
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

      // Vertical
      const relativeY = iframeY - rect.top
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
    [toIframeCoords],
  )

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

  const handleDragStart = useCallback(
    (e: React.DragEvent) => {
      const hovered = hoveredRef.current
      if (!hovered) {
        e.preventDefault()
        return
      }

      const preview = createDragPreview(hovered.element)
      dragPreviewRef.current = preview
      e.dataTransfer.setDragImage(preview, 0, 0)
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', hovered.nodeId)

      setIsDragging(true)
      setDraggedNodeId(hovered.nodeId)
      setSelectedNodeId(hovered.nodeId)
      setSelectedRect(hovered.rect)
      setHoveredNodeId(null)
      setHoveredRect(null)

      log(`Drag started: ${hovered.nodeId}`)
    },
    [log],
  )

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'move'

      const iframe = iframeRef.current
      if (!iframe?.contentWindow) return

      const result = getElementAtPoint(e.clientX, e.clientY)
      if (!result) {
        setDropTarget(null)
        return
      }

      const targetElement = result.element
      const targetRect = result.rect
      const nodeId = targetElement.getAttribute('data-node-id')

      // If hovering over the dragged element itself or its children, show no drop target
      const draggedEl = iframe.contentWindow.document.querySelector(
        `[data-node-id="${draggedNodeId}"]`,
      )

      if (
        draggedEl &&
        (nodeId === draggedNodeId || draggedEl.contains(targetElement))
      ) {
        setDropTarget(null)
        return
      }

      if (!nodeId) {
        setDropTarget(null)
        return
      }

      const acceptsChildren =
        targetElement.getAttribute('data-accepts-children') === 'true'
      const { position, direction } = getDropInfo(
        e.clientX,
        e.clientY,
        targetElement,
        targetRect,
        acceptsChildren,
      )

      setDropTarget({ nodeId, position, rect: targetRect, direction })
    },
    [getElementAtPoint, draggedNodeId, getDropInfo],
  )

  const handleDragEnd = useCallback(() => {
    if (dragPreviewRef.current) {
      dragPreviewRef.current.remove()
      dragPreviewRef.current = null
    }

    if (dropTarget && draggedNodeId) {
      log(
        `Drop: "${draggedNodeId}" → ${dropTarget.position} "${dropTarget.nodeId}" (${dropTarget.direction})`,
      )
    }

    setIsDragging(false)
    setDraggedNodeId(null)
    setDropTarget(null)
  }, [dropTarget, draggedNodeId, log])

  return (
    <div style={{ padding: '32px' }}>
      <h2 style={{ marginBottom: '16px' }}>Iframe Editor POC — Drag & Drop</h2>

      <div style={{ marginBottom: '16px', fontSize: '14px', color: '#666' }}>
        <p style={{ margin: '0 0 8px' }}>
          <strong>Instructions:</strong> Hover and drag. Layout direction
          detected from sibling positions.
        </p>
        <div>Hovered: {hoveredNodeId ?? 'none'}</div>
        <div>Selected: {selectedNodeId ?? 'none'}</div>
        <div>Dragging: {isDragging ? draggedNodeId : 'no'}</div>
        <div>
          Drop:{' '}
          {dropTarget
            ? `${dropTarget.position} "${dropTarget.nodeId}" (${dropTarget.direction})`
            : 'none'}
        </div>
      </div>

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

      <div
        style={{
          width: '800px',
          border: '1px solid #ccc',
          borderRadius: '8px',
        }}
      >
        <div ref={containerRef} style={{ position: 'relative', width: '100%' }}>
          <IFrame style={{ width: '100%', height: '200px' }} ref={iframeRef}>
            <PageContent />
          </IFrame>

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

          {hoveredRect && hoveredNodeId !== selectedNodeId && !isDragging && (
            <SelectionOverlay
              rect={hoveredRect}
              color="#3b82f6"
              label={hoveredNodeId ?? undefined}
            />
          )}

          {selectedRect && (
            <SelectionOverlay
              rect={selectedRect}
              color="#22c55e"
              label={selectedNodeId ?? undefined}
              isDragging={isDragging}
            />
          )}

          {dropTarget && <DropIndicator target={dropTarget} />}
        </div>
      </div>
    </div>
  )
}
