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
