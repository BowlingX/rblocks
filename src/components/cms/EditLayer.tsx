// components/cms/EditLayer.tsx (Client Component)
'use client'

import React, { useEffect, useRef, useState, useCallback } from 'react'
import BlocksNodeDefinition, { IBlocksNode } from './BlocksNodeDefinition'
import HoverOverlay from './HoverOverlay' // Keep using HoverOverlay, it's just a visual box

// --- Helper to parse computed track sizes (e.g., "100px 100px 150px") ---
// (Unchanged - used for both columns and rows now)
const parseComputedTrackSizes = (
  tracksString: string | undefined | null,
): number[] => {
  if (!tracksString || tracksString === 'none') return [] // Handle 'none' case
  // Split by space and parse parseFloat (assuming 'px')
  return tracksString
    .split(/\s+/)
    .map((size) => parseFloat(size))
    .filter((size) => !isNaN(size) && size > 0)
}

// --- Helper to calculate cumulative offsets (Unchanged) ---
const calculateCumulativeOffsets = (
  sizes: number[],
  gapPx: number,
): number[] => {
  const cumulativeOffsets: number[] = [0]
  let currentOffset = 0
  for (let i = 0; i < sizes.length - 1; i++) {
    currentOffset += sizes[i] + gapPx
    cumulativeOffsets.push(currentOffset)
  }
  return cumulativeOffsets
}

const EditLayer: React.FC = () => {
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
    console.log('Client: EditLayer mounted. Attaching delegated listeners.')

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

      // --- Calculate Offset from mouse to element top-left ---
      const rect = target.getBoundingClientRect()
      const offsetX = event.clientX - rect.left
      const offsetY = event.clientY - rect.top
      // --- End Calculate Offset ---

      // --- Get Computed Styles and Parse ---
      const computedStyle = window.getComputedStyle(parentGridElement)

      // Columns Parsing
      const colsString = computedStyle.gridTemplateColumns
      const parentGridColWidthsPx = parseComputedTrackSizes(colsString) // Use helper
      const parentGridTotalCols = parentGridColWidthsPx.length
      const colGapString = computedStyle.columnGap
      let parentGridColGapPx = 0
      if (colGapString && colGapString !== 'normal') {
        parentGridColGapPx = parseFloat(colGapString)
        if (isNaN(parentGridColGapPx)) parentGridColGapPx = 0
      }
      // Calculate cumulative left offsets for column starts
      const parentGridColCumulativeLeftsPx = calculateCumulativeOffsets(
        parentGridColWidthsPx,
        parentGridColGapPx,
      )

      // Rows Parsing (Attempting from computed style)
      const rowsString = computedStyle.gridTemplateRows
      const parentGridRowHeightsPx = parseComputedTrackSizes(rowsString) // Use same helper
      const parentGridTotalRows = parentGridRowHeightsPx.length
      const rowGapString = computedStyle.rowGap
      let parentGridRowGapPx = 0
      if (rowGapString && rowGapString !== 'normal') {
        parentGridRowGapPx = parseFloat(rowGapString)
        if (isNaN(parentGridRowGapPx)) parentGridRowGapPx = 0
      }
      // Calculate cumulative top offsets for row starts
      const parentGridRowCumulativeTopsPx = calculateCumulativeOffsets(
        parentGridRowHeightsPx,
        parentGridRowGapPx,
      )
      // --- End Computed Styles Parsing ---

      // --- Crucial Warnings & Checks ---
      if (parentGridTotalCols === 0) {
        console.error(
          `CRITICAL: Could not parse computed gridTemplateColumns ("${colsString}"). Cannot initiate drag accurately.`,
        )
        event.preventDefault() // Prevent drag if columns can't be determined.
        return
      }
      if (parentGridTotalRows === 0 && rowsString && rowsString !== 'none') {
        console.warn(
          `WARNING: Could not parse computed gridTemplateRows ("${rowsString}") into pixel values. ` +
            `This often happens with 'auto', 'fr', or 'minmax'. Row positioning during drag will likely be inaccurate or default to row 1.`,
        )
        // Proceed, but expect potential row issues.
      }
      // --- End Warnings ---

      // --- Read dragged element's current spans from CSS Vars ---
      const draggedComputedStyle = window.getComputedStyle(target)
      let draggedColSpan = parseInt(
        draggedComputedStyle.getPropertyValue('--grid-col-span') || '1',
        10,
      )
      let draggedRowSpan = parseInt(
        draggedComputedStyle.getPropertyValue('--grid-row-span') || '1',
        10,
      )
      if (isNaN(draggedColSpan) || draggedColSpan < 1) draggedColSpan = 1 // Ensure at least 1
      if (isNaN(draggedRowSpan) || draggedRowSpan < 1) draggedRowSpan = 1 // Ensure at least 1
      // --- End reading spans ---

      // Log detailed start info
      console.log(
        `Drag Start: Node ${targetNodeId} (Span: ${draggedColSpan}x${draggedRowSpan}, Offset: ${offsetX.toFixed(0)}, ${offsetY.toFixed(0)}) ` +
          `from Grid ${parentGridElement.nodeId} (Cols: ${parentGridTotalCols} [${parentGridColWidthsPx.map((w) => w.toFixed(1)).join(' ')}], ` +
          `Rows: ${parentGridTotalRows} [${parentGridRowHeightsPx.map((h) => h.toFixed(1)).join(' ')}], ` +
          `ColGap: ${parentGridColGapPx}px, RowGap: ${parentGridRowGapPx}px)`,
      )

      // Set drag state
      setIsDragging(true)
      setDraggedNodeId(targetNodeId)
      draggedElementRef.current = target
      dragContextRef.current = {
        // Store all parsed and calculated context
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
      }

      console.log(dragContextRef.current)
      // Update element state and DataTransfer
      target.setDragging(true)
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

        // Get dimensions of the grid container
        const gridRect = parentGridElement.getBoundingClientRect()

        // Calculate the adjusted pointer position (effective top-left of dragged element)
        const adjustedX = event.clientX - offsetX
        const adjustedY = event.clientY - offsetY

        // --- Column Calculation using Cumulative Offsets ---
        let targetColStart = 1 // Default to first column
        const relativeX = adjustedX - gridRect.left // X position relative to grid content box left

        // Find the column index where the relativeX falls
        let colIndex = 0
        // Iterate through the START positions of each column
        for (let i = 0; i < parentGridColCumulativeLeftsPx.length; i++) {
          // If relativeX is at or after the start of this column's offset
          if (relativeX >= parentGridColCumulativeLeftsPx[i]) {
            colIndex = i // This is a potential column index (0-based)
          } else {
            break // We've gone past the target column's start
          }
        }

        // Refine snapping: Check if pointer is past the midpoint of the identified column
        // Ensure colIndex is valid for accessing widths array
        if (
          colIndex < parentGridColWidthsPx.length &&
          parentGridColWidthsPx[colIndex] > 0
        ) {
          const colLeft = parentGridColCumulativeLeftsPx[colIndex]
          const colWidth = parentGridColWidthsPx[colIndex]
          const midPoint = colLeft + colWidth / 2
          // If past the midpoint AND there is a next column
          if (relativeX > midPoint && colIndex + 1 < parentGridTotalCols) {
            colIndex = colIndex + 1 // Snap to the start of the next column
          }
        }
        // Clamp colIndex to valid range [0, totalCols - 1]
        colIndex = Math.max(0, Math.min(colIndex, parentGridTotalCols - 1))

        // Convert 0-based index to 1-based grid column start line
        targetColStart = colIndex + 1

        // Apply Column Constraint (prevent element overflow)
        const maxColStart = Math.max(
          1,
          parentGridTotalCols - draggedColSpan + 1,
        )
        targetColStart = Math.max(1, Math.min(targetColStart, maxColStart))
        // --- End Column Calculation ---

        // --- Row Calculation (using cumulative offsets - mirrors column logic) ---
        let targetRowStart = 1 // Default to first row
        const relativeY = adjustedY - gridRect.top // Y position relative to grid content box top

        // Find the row index where the relativeY falls using cumulative tops
        let rowIndex = 0
        // Check if row parsing was successful before calculating
        if (
          parentGridTotalRows > 0 &&
          parentGridRowCumulativeTopsPx.length > 0
        ) {
          // Iterate through the START positions of each row
          for (let i = 0; i < parentGridRowCumulativeTopsPx.length; i++) {
            // If relativeY is at or after the start of this row's offset
            if (relativeY >= parentGridRowCumulativeTopsPx[i]) {
              rowIndex = i // This is a potential row index (0-based)
            } else {
              break // We've gone past the target row's start
            }
          }

          // Refine snapping: Check if pointer is past the midpoint of the identified row
          // Ensure rowIndex is valid for accessing heights array
          if (
            rowIndex < parentGridRowHeightsPx.length &&
            parentGridRowHeightsPx[rowIndex] > 0
          ) {
            const rowTop = parentGridRowCumulativeTopsPx[rowIndex]
            const rowHeight = parentGridRowHeightsPx[rowIndex]
            const midPoint = rowTop + rowHeight / 2
            // If past the midpoint AND there is a next row defined
            if (relativeY > midPoint && rowIndex + 1 < parentGridTotalRows) {
              rowIndex = rowIndex + 1 // Snap to the start of the next row
            }
          }
          // Clamp rowIndex to valid range [0, totalRows - 1]
          rowIndex = Math.max(0, Math.min(rowIndex, parentGridTotalRows - 1))
        }
        // If row parsing failed or relativeY is negative, rowIndex remains 0, targetRowStart will be 1.

        // Convert 0-based index to 1-based grid row start line
        targetRowStart = rowIndex + 1

        // Apply Row Constraint (only if totalRows could be determined)
        if (parentGridTotalRows > 0) {
          const maxRowStart = Math.max(
            1,
            parentGridTotalRows - draggedRowSpan + 1,
          )
          targetRowStart = Math.max(1, Math.min(targetRowStart, maxRowStart))
        } else {
          // Fallback if rows are unknown - just ensure it's at least 1
          targetRowStart = Math.max(1, targetRowStart)
        }
        // --- End Row Calculation ---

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
        alert(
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
      console.log('Client: EditLayer unmounting. Removing delegated listeners.')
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
  ]) // Ensure all dependencies are listed

  // --- Render ---
  return (
    <>
      {/* Defines the <blocks-node> element and registers instances */}
      <BlocksNodeDefinition
        onNodeConnected={handleNodeConnected}
        onNodeDisconnected={handleNodeDisconnected}
      />

      {/* Renders the overlay based on the unified active rect state */}
      <HoverOverlay rect={activeOverlayRect} />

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
