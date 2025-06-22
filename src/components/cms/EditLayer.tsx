// components/cms/EditLayer.tsx (Client Component)
'use client'

import React, { useEffect, useRef, useState, useCallback } from 'react'
import HoverOverlay from './HoverOverlay'
import BlocksNodeDefinition, { IBlocksNode } from './BlocksNodeDefinition'
import { createDragState, estimateNextGridPosition } from '@/lib/math/grid'
import { createDragImageFromSvg, createSvgPlaceholder } from '@/lib/drag-drop' // Keep using HoverOverlay, it's just a visual box

interface Props {
  window: Window
}

const EditLayer = ({ window }: Props) => {
  const document = window.document
  const nodeRegistry = useRef<Map<string, IBlocksNode>>(new Map())
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null)
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  // --- Unified state for the active overlay's position ---
  // This will hold the rect for EITHER the selected or hovered node
  const [activeOverlayRect, setActiveOverlayRect] = useState<DOMRect | null>(
    null,
  )

  const [isDragging, setIsDragging] = useState<boolean>(false)
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null)
  const draggedElementRef = useRef<IBlocksNode | null>(null)
  // Update context ref type to store gap as a number (pixels)
  // Update context ref type to include offsets
  const dragContextRef = useRef<{
    parentGridElement: IBlocksNode | null
    // Column Info
    parentGridColWidthsPx: number[]
    parentGridColCumulativeLeftsPx: number[]
    parentGridTotalCols: number
    parentGridColGapPx: number
    // Row Info (Now mirroring column approach)
    parentGridRowHeightsPx: number[] // Parsed computed row heights
    parentGridRowCumulativeTopsPx: number[] // Calculated top offsets
    parentGridTotalRows: number // Total rows from parsing
    parentGridRowGapPx: number
    // Dragged Item Info
    draggedColSpan: number
    draggedRowSpan: number
    offsetX: number
    offsetY: number
  }>({
    parentGridElement: null,
    parentGridColWidthsPx: [],
    parentGridColCumulativeLeftsPx: [0],
    parentGridTotalCols: 0,
    parentGridColGapPx: 0,
    parentGridRowHeightsPx: [],
    parentGridRowCumulativeTopsPx: [0],
    parentGridTotalRows: 0,
    parentGridRowGapPx: 0, // Initialize
    draggedColSpan: 1,
    draggedRowSpan: 1,
    offsetX: 0,
    offsetY: 0,
  })

  // --- Callbacks for node registration (remain the same) ---
  const handleNodeConnected = useCallback(
    (nodeId: string, element: IBlocksNode) => {
      nodeRegistry.current.set(nodeId, element)
    },
    [],
  )

  const handleNodeDisconnected = useCallback(
    (nodeId: string) => {
      const existed = nodeRegistry.current.delete(nodeId)
      if (existed) {
        // If the disconnected node was active, clear states and overlay
        setSelectedNodeId((prevId) => {
          if (prevId === nodeId) setActiveOverlayRect(null) // Clear overlay if selected node disappears
          return prevId === nodeId ? null : prevId
        })
        setHoveredNodeId((prevId) => {
          // Only clear overlay if the DISCONNECTED node was the hovered one
          // AND no node is selected (selection takes precedence)
          if (prevId === nodeId && selectedNodeId === null) {
            // Check selectedNodeId here
            setActiveOverlayRect(null)
          }
          return prevId === nodeId ? null : prevId
        })
      }
    },
    [selectedNodeId],
  ) // Add selectedNodeId dependency

  // --- Delegated Event Handlers ---
  useEffect(() => {
    const handleMouseOver = (event: MouseEvent) => {
      if (isDragging) return // Ignore hover when dragging

      const target = event.target as HTMLElement
      const blocksNodeElement = target.closest(
        'blocks-node',
      ) as IBlocksNode | null
      const currentTargetNodeId = blocksNodeElement?.nodeId ?? null

      // Update internal hover state regardless (might be useful later)
      if (currentTargetNodeId && currentTargetNodeId !== hoveredNodeId) {
        if (hoveredNodeId)
          nodeRegistry.current.get(hoveredNodeId)?.setHovered(false)
        blocksNodeElement?.setHovered(true)
        setHoveredNodeId(currentTargetNodeId)
      } else if (!currentTargetNodeId && hoveredNodeId) {
        nodeRegistry.current.get(hoveredNodeId)?.setHovered(false)
        setHoveredNodeId(null)
      }

      // --- Show overlay ONLY if nothing is selected ---
      if (!selectedNodeId) {
        // <-- Check if selected
        if (currentTargetNodeId) {
          const rect = blocksNodeElement.getBoundingClientRect()
          setActiveOverlayRect(rect)
        } else {
          // Moving mouse off a node when nothing selected
          setActiveOverlayRect(null)
        }
      }
    }

    const handleMouseOut = (event: MouseEvent) => {
      if (isDragging) return // Ignore hover when dragging

      const relatedTarget = event.relatedTarget as Node | null
      // Only clear hover overlay if nothing is selected and mouse leaves relevant area
      if (!selectedNodeId) {
        // <-- Check if selected
        const currentHoveredElement = hoveredNodeId
          ? nodeRegistry.current.get(hoveredNodeId)
          : null
        if (
          !relatedTarget ||
          (currentHoveredElement &&
            !currentHoveredElement.contains(relatedTarget))
        ) {
          if (hoveredNodeId)
            nodeRegistry.current.get(hoveredNodeId)?.setHovered(false)
          setHoveredNodeId(null)
          setActiveOverlayRect(null) // Clear hover overlay
        }
      }
    }

    const handleClick = (event: MouseEvent) => {
      if (isDragging) return // Ignore hover when dragging

      const target = event.target as HTMLElement
      const blocksNodeElement = target.closest(
        'blocks-node',
      ) as IBlocksNode | null
      const targetNodeId = blocksNodeElement?.nodeId ?? null

      if (targetNodeId) {
        event.preventDefault()
        event.stopPropagation()

        // --- Toggle Selection Logic ---
        if (targetNodeId === selectedNodeId) {
          // Clicked on already selected node: DESELECT
          console.log('Deselecting Node ID:', targetNodeId)
          blocksNodeElement?.setSelected(false)
          setSelectedNodeId(null)
          // Hide overlay (unless the element is still hovered - mouseover will handle this)
          // Check if still hovering the deselected element
          if (hoveredNodeId === targetNodeId) {
            setActiveOverlayRect(blocksNodeElement.getBoundingClientRect()) // Show hover overlay
          } else {
            setActiveOverlayRect(null) // Hide overlay completely
          }
        } else {
          // Clicked on a new node: SELECT
          console.log('Selecting Node ID:', targetNodeId)
          // Deselect previous (if any)
          if (selectedNodeId) {
            nodeRegistry.current.get(selectedNodeId)?.setSelected(false)
          }
          // Select new
          blocksNodeElement?.setSelected(true)
          setSelectedNodeId(targetNodeId)
          // Show overlay for the selected element
          const rect = blocksNodeElement.getBoundingClientRect()
          setActiveOverlayRect(rect)
        }
      } else {
        // Clicked outside any node: DESELECT CURRENT (if any)
        if (selectedNodeId) {
          console.log('Deselecting Node ID (click outside):', selectedNodeId)
          nodeRegistry.current.get(selectedNodeId)?.setSelected(false)
          setSelectedNodeId(null)
          setActiveOverlayRect(null) // Hide overlay
        }
      }
    }

    // --- DRAG handlers ---
    // --- DRAG handlers ---
    const handleDragStart = (event: DragEvent) => {
      const target = event.target as IBlocksNode // Drag starts directly on the blocks-node
      const targetNodeId = target.nodeId
      setSelectedNodeId(null)
      nodeRegistry.current.get(selectedNodeId)?.setSelected(false)
      // Ensure it's a draggable node, it's selected, and dataTransfer exists
      if (!targetNodeId || !event.dataTransfer) {
        console.log('Drag prevented: Not selected or no dataTransfer.')
        event.preventDefault()
        return
      }

      // Find parent grid using DOM traversal
      const parentGridElement = target.parentElement?.closest(
        `blocks-node[data-node-type="grid"]:not([data-node-id="${targetNodeId}"])`,
      ) as IBlocksNode | null

      // Ensure parent is a valid grid element
      if (!parentGridElement?.nodeId) {
        console.warn('Cannot drag: Parent grid element not found.')
        event.preventDefault()
        return
      }

      const state = createDragState(event, target)

      if (!state) {
        event.preventDefault()
        return
      }
      // Set drag state
      setIsDragging(true)
      setDraggedNodeId(targetNodeId)
      draggedElementRef.current = target
      dragContextRef.current = state

      // Update element state and DataTransfer
      target.setDragging(true)
      const rect = target.getBoundingClientRect()
      const svgString = createSvgPlaceholder(rect.width, rect.height)
      const img = createDragImageFromSvg(svgString)
      const t = document.createElement('div')
      t.className = 'bg-blue-200'
      t.style.width = `${rect.width}px`
      t.style.height = `${rect.height}px`
      t.style.pointerEvents = 'none'
      document.body.appendChild(t)
      requestAnimationFrame(() => {
        document.body.removeChild(t)
      })
      const offsetX = event.clientX - rect.left
      const offsetY = event.clientY - rect.top

      event.dataTransfer.setDragImage(t, offsetX, offsetY)
      event.dataTransfer.setData('text/plain', targetNodeId) // Necessary for drag operation
      event.dataTransfer.effectAllowed = 'move'
      // Hide overlay during drag
      setActiveOverlayRect(null)

      // Optional: Customize drag image to better reflect the element
      // event.dataTransfer.setDragImage(target, offsetX, offsetY);
    }

    const handleDragOver = (event: DragEvent) => {
      // Retrieve full context including detailed column and row info
      const {
        parentGridElement,
        parentGridColWidthsPx,
        parentGridColCumulativeLeftsPx,
        parentGridTotalCols,
        parentGridColGapPx,
        parentGridRowHeightsPx,
        parentGridRowCumulativeTopsPx,
        parentGridTotalRows,
        parentGridRowGapPx,
        draggedColSpan,
        draggedRowSpan,
        offsetX,
        offsetY,
      } = dragContextRef.current

      // --- Basic checks ---
      if (
        !isDragging ||
        !draggedElementRef.current ||
        !parentGridElement ||
        parentGridTotalCols <= 0 ||
        !event.dataTransfer
      ) {
        // If not dragging or essential context missing, do nothing
        return
      }

      const potentialDropGrid = parentGridElement

      // TODO: Handle moving items between grids ...

      // --- Check if dragging over the ORIGINAL parent grid ---
      if (potentialDropGrid && potentialDropGrid === parentGridElement) {
        event.preventDefault() // CRUCIAL: Allows the 'drop' event to fire
        event.dataTransfer.dropEffect = 'move' // Indicate a valid drop target

        const { targetRowStart, targetColStart } = estimateNextGridPosition(
          parentGridElement,
          event.clientX,
          event.clientY,
          offsetX,
          offsetY,
          parentGridColCumulativeLeftsPx,
          parentGridRowCumulativeTopsPx,
          parentGridRowHeightsPx,
          parentGridColWidthsPx,
          parentGridTotalCols,
          parentGridTotalRows,
          draggedColSpan,
          draggedRowSpan,
        )

        // --- Apply CSS Variables to the element being dragged ---
        // This provides the visual feedback during the drag
        draggedElementRef.current.applyCssVariable(
          '--grid-col-start',
          targetColStart.toString(),
        )
        draggedElementRef.current.applyCssVariable(
          '--grid-row-start',
          targetRowStart.toString(),
        )
      } else {
        // If dragging over something other than the original parent grid,
        // or if initial checks failed.
        event.dataTransfer.dropEffect = 'none' // Indicate cannot drop here
      }
    }

    const handleDrop = (event: DragEvent) => {
      const { parentGridElement } = dragContextRef.current
      if (
        !isDragging ||
        !draggedNodeId ||
        !draggedElementRef.current ||
        !parentGridElement
      ) {
        cleanupDragState()
        return
      }
      // ... (Drop logic remains the same - read final CSS vars, call API) ...

      if (parentGridElement) {
        event.preventDefault()
        const finalCol =
          draggedElementRef.current.style.getPropertyValue('--grid-col-start')
        const finalRow =
          draggedElementRef.current.style.getPropertyValue('--grid-row-start')
        console.log(
          `SAVE NEEDED: Update ${draggedNodeId} layout to Col ${finalCol}, Row ${finalRow}`,
        )
      }
      cleanupDragState()
    }

    const handleDragEnd = (event: DragEvent) => {
      cleanupDragState()
    }

    const cleanupDragState = () => {
      if (draggedNodeId) {
        nodeRegistry.current.get(draggedNodeId)?.setDragging(false)
      }
      setIsDragging(false)
      setDraggedNodeId(null)
      draggedElementRef.current = null
      // Reset context including spans
      dragContextRef.current = {
        // Reset context including offsets
        parentGridElement: null,
        parentGridGapPx: 0,
        draggedColSpan: 1,
        draggedRowSpan: 1,
        offsetX: 0,
        offsetY: 0,
      }

      // Restore overlay logic... (same as before)
    }

    // Attach delegated listeners
    document.body.addEventListener('mouseover', handleMouseOver)
    document.body.addEventListener('mouseout', handleMouseOut)
    document.body.addEventListener('click', handleClick, true)

    document.body.addEventListener('dragstart', handleDragStart)
    document.body.addEventListener('dragover', handleDragOver)
    document.body.addEventListener('drop', handleDrop)
    document.body.addEventListener('dragend', handleDragEnd)

    // Cleanup delegated listeners
    return () => {
      document.body.removeEventListener('mouseover', handleMouseOver)
      document.body.removeEventListener('mouseout', handleMouseOut)
      document.body.removeEventListener('click', handleClick, true)
      document.body.removeEventListener('dragstart', handleDragStart)
      document.body.removeEventListener('dragover', handleDragOver)
      document.body.removeEventListener('drop', handleDrop)
      document.body.removeEventListener('dragend', handleDragEnd)
    }
  }, [
    hoveredNodeId,
    selectedNodeId,
    handleNodeConnected,
    handleNodeDisconnected,
    isDragging,
    draggedNodeId,
    document.body,
  ]) // Ensure all dependencies are listed

  // --- Render ---
  return (
    <>
      {/* Defines the <blocks-node> element and registers instances */}
      <BlocksNodeDefinition
        window={window}
        onNodeConnected={handleNodeConnected}
        onNodeDisconnected={handleNodeDisconnected}
      />

      {/* Renders the overlay based on the unified active rect state */}
      <HoverOverlay
        selectedNodeId={selectedNodeId || hoveredNodeId}
        rect={activeOverlayRect}
      />

      {/* The visible editor UI placeholder */}
      <div
        style={{
          position: 'fixed',
          bottom: '10px',
          left: '10px',
          background: 'rgba(0, 0, 255, 0.7)',
          color: 'white',
          padding: '10px 20px',
          borderRadius: '5px',
          zIndex: 1000,
          pointerEvents: 'none',
        }}
      >
        Editor Layer (Client) <br />
        Nodes: {nodeRegistry.current.size} <br />
        Hovered ID: {hoveredNodeId || 'None'} <br />
        Selected ID: {selectedNodeId || 'None'}
      </div>
    </>
  )
}

export default EditLayer
