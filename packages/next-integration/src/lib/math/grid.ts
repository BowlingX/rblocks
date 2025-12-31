import { IBlocksNode } from '@/components/cms/BlocksNodeDefinition'
// --- Helper to parse computed track sizes (e.g., "100px 100px 150px") ---
// (Unchanged - used for both columns and rows now)
export const parseComputedTrackSizes = (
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
export const calculateCumulativeOffsets = (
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

export const createDragState = (event: DragEvent, target: IBlocksNode) => {
  const targetNodeId = target.nodeId
  // Find parent grid using DOM traversal
  const parentGridElement = target.parentElement?.closest(
    `blocks-node[data-node-type="grid"]:not([data-node-id="${targetNodeId}"])`,
  ) as IBlocksNode | null

  if (!parentGridElement) {
    return
  }

  // --- Calculate Offset from mouse to element top-left ---
  const rect = target.getBoundingClientRect()
  const offsetX = event.clientX - rect.left
  const offsetY = event.clientY - rect.top

  const computedStyle = window.getComputedStyle(parentGridElement)

  const colsString = computedStyle.gridTemplateColumns
  const parentGridColWidthsPx = parseComputedTrackSizes(colsString) // Use helper
  const parentGridTotalCols = parentGridColWidthsPx.length
  const colGapString = computedStyle.columnGap
  let parentGridColGapPx = 0
  if (colGapString && colGapString !== 'normal') {
    parentGridColGapPx = parseFloat(colGapString)
    if (isNaN(parentGridColGapPx)) parentGridColGapPx = 0
  }

  const parentGridColCumulativeLeftsPx = calculateCumulativeOffsets(
    parentGridColWidthsPx,
    parentGridColGapPx,
  )

  const rowsString = computedStyle.gridTemplateRows
  const parentGridRowHeightsPx = parseComputedTrackSizes(rowsString) // Use same helper
  const parentGridTotalRows = parentGridRowHeightsPx.length
  const rowGapString = computedStyle.rowGap
  let parentGridRowGapPx = 0
  if (rowGapString && rowGapString !== 'normal') {
    parentGridRowGapPx = parseFloat(rowGapString)
    if (isNaN(parentGridRowGapPx)) parentGridRowGapPx = 0
  }

  const parentGridRowCumulativeTopsPx = calculateCumulativeOffsets(
    parentGridRowHeightsPx,
    parentGridRowGapPx,
  )

  if (parentGridTotalCols === 0) {
    console.error(
      `CRITICAL: Could not parse computed gridTemplateColumns ("${colsString}"). Cannot initiate drag accurately.`,
    )
    return
  }
  if (parentGridTotalRows === 0 && rowsString && rowsString !== 'none') {
    console.warn(
      `WARNING: Could not parse computed gridTemplateRows ("${rowsString}") into pixel values. ` +
        `This often happens with 'auto', 'fr', or 'minmax'. Row positioning during drag will likely be inaccurate or default to row 1.`,
    )
  }

  const draggedComputedStyle = window.getComputedStyle(target)
  let draggedColSpan = parseInt(
    draggedComputedStyle.getPropertyValue('--grid-col-span') || '1',
    10,
  )
  let draggedRowSpan = parseInt(
    draggedComputedStyle.getPropertyValue('--grid-row-span') || '1',
    10,
  )
  if (isNaN(draggedColSpan) || draggedColSpan < 1) draggedColSpan = 1
  if (isNaN(draggedRowSpan) || draggedRowSpan < 1) draggedRowSpan = 1

  console.log(
    `Drag Start: Node ${targetNodeId} (Span: ${draggedColSpan}x${draggedRowSpan}, Offset: ${offsetX.toFixed(0)}, ${offsetY.toFixed(0)}) ` +
      `from Grid ${parentGridElement.nodeId} (Cols: ${parentGridTotalCols} [${parentGridColWidthsPx.map((w) => w.toFixed(1)).join(' ')}], ` +
      `Rows: ${parentGridTotalRows} [${parentGridRowHeightsPx.map((h) => h.toFixed(1)).join(' ')}], ` +
      `ColGap: ${parentGridColGapPx}px, RowGap: ${parentGridRowGapPx}px)`,
  )

  return {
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
}

export const estimateNextGridPosition = (
  parentGridElement: HTMLElement,
  clientX: number,
  clientY: number,
  offsetX: number,
  offsetY: number,
  parentGridColCumulativeLeftsPx: number[],
  parentGridRowCumulativeTopsPx: number[],
  parentGridRowHeightsPx: number[],
  parentGridColWidthsPx: number[],
  parentGridTotalCols: number,
  parentGridTotalRows: number,
  draggedColSpan: number,
  draggedRowSpan: number,
) => {
  // Get dimensions of the grid container
  const gridRect = parentGridElement.getBoundingClientRect()

  // Calculate the adjusted pointer position (effective top-left of dragged element)
  const adjustedX = clientX - offsetX
  const adjustedY = clientY - offsetY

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
  const maxColStart = Math.max(1, parentGridTotalCols - draggedColSpan + 1)
  targetColStart = Math.max(1, Math.min(targetColStart, maxColStart))
  // --- End Column Calculation ---

  // --- Row Calculation (using cumulative offsets - mirrors column logic) ---
  let targetRowStart = 1 // Default to first row
  const relativeY = adjustedY - gridRect.top // Y position relative to grid content box top

  // Find the row index where the relativeY falls using cumulative tops
  let rowIndex = 0
  // Check if row parsing was successful before calculating
  if (parentGridTotalRows > 0 && parentGridRowCumulativeTopsPx.length > 0) {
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
    const maxRowStart = Math.max(1, parentGridTotalRows - draggedRowSpan + 1)
    targetRowStart = Math.max(1, Math.min(targetRowStart, maxRowStart))
  } else {
    // Fallback if rows are unknown - just ensure it's at least 1
    targetRowStart = Math.max(1, targetRowStart)
  }
  // --- End Row Calculation ---

  return {
    targetColStart,
    targetRowStart,
  }
}
