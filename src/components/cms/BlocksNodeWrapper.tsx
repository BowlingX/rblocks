// components/cms/BlocksNodeWrapper.tsx (RSC)
import React from 'react'
import type { GridItemLayout, GridData } from '@/lib/cms-data'
import styles from './bocks-node.module.css'

interface BlocksNodeWrapperProps {
  nodeId: string
  nodeType: string
  nodeData: any
  layout?: Partial<GridItemLayout>
  children?: React.ReactNode
}

const BlocksNodeWrapper: React.FC<BlocksNodeWrapperProps> = ({
  nodeId,
  nodeType,
  nodeData,
  layout,
  children,
}) => {
  let wrapperStyle: React.CSSProperties = {}
  const dataAttributes: { [key: string]: string } = {
    'data-node-id': nodeId,
    'data-node-type': nodeType,
  }

  // --- Handle Grid Items ---
  if (layout) {
    // ... (setting CSS vars --grid-col-start etc. remains the same) ...
    if (layout.gridColumnStart)
      wrapperStyle['--grid-col-start'] = layout.gridColumnStart.toString()
    if (layout.gridColumnSpan)
      wrapperStyle['--grid-col-span'] = layout.gridColumnSpan.toString()
    if (layout.gridRowStart)
      wrapperStyle['--grid-row-start'] = layout.gridRowStart.toString()
    if (layout.gridRowSpan)
      wrapperStyle['--grid-row-span'] = layout.gridRowSpan.toString()

    // Apply initial grid positioning via CSS vars
    const colSpan = layout.gridColumnSpan || 1
    const rowSpan = layout.gridRowSpan || 1
    wrapperStyle.gridColumn = `var(--grid-col-start, auto) / span var(--grid-col-span, ${colSpan})`
    wrapperStyle.gridRow = `var(--grid-row-start, auto) / span var(--grid-row-span, ${rowSpan})`
  }

  wrapperStyle = {
    ...wrapperStyle,
    anchorName: `--node-${nodeId}`,
  }

  // --- Add Data Attributes for Grid Containers ---
  if (nodeType === 'grid') {
    const gridData = nodeData as GridData
    wrapperStyle = {
      ...wrapperStyle,
      display: 'grid',
      gridTemplateRows: `repeat(${gridData.rows}, 125px)`,
      gridTemplateColumns: `repeat(${gridData.columns}, 1fr)`,
      gap: gridData.gap,
    }
    if (gridData.columns) {
      dataAttributes['data-grid-columns'] = gridData.columns.toString()
    }
    // --- REMOVED data-grid-gap attribute ---
  }

  return React.createElement(
    'blocks-node',
    {
      ...dataAttributes,
      className: styles.test,
      style: wrapperStyle,
    },
    children,
  )
}

export default BlocksNodeWrapper
