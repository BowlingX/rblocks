// lib/cms-renderer.tsx
import React from 'react'
import type { CmsNode } from './cms-data'
import BlocksNodeWrapper from '@/components/cms/BlocksNodeWrapper'

// Define the shape of the components map
type ComponentMap = {
  [key: string]: React.ComponentType<any> // Allow any props for now
}

export const renderNode = async (
  nodeData: CmsNode | null,
  components: ComponentMap,
  parentType?: string,
): Promise<React.ReactNode | null> => {
  if (!nodeData) {
    return null
  }

  const Component = components[nodeData.type]
  if (!Component) {
    console.warn(`No component found for type: ${nodeData.type}`)
    return <div key={nodeData.id}>Unknown component type: {nodeData.type}</div>
  }

  // Recursively render children first
  const children = nodeData.children
    ? await Promise.all(
        nodeData.children.map((child) =>
          renderNode(child, components, nodeData.type),
        ),
      )
    : []

  const componentProps = { data: nodeData.data }
  // Pass children ONLY to Grid component (or others that expect structure)
  const childrenToPass = nodeData.type === 'grid' ? children : undefined

  const renderedComponent = React.createElement(
    Component,
    { key: nodeData.id, ...componentProps },
    childrenToPass, // Pass children here if needed by the component
  )

  // --- No need to calculate layoutStyles here anymore ---
  // The wrapper now handles this based on nodeData.layout

  // Wrap the rendered component
  return React.createElement(
    BlocksNodeWrapper,
    {
      key: `${nodeData.id}-wrapper`,
      nodeId: nodeData.id,
      nodeData: nodeData.data,
      nodeType: nodeData.type, // Pass node type
      layout: parentType === 'grid' ? nodeData.layout : undefined, // Pass layout ONLY if child of grid
    },
    renderedComponent,
  )
}
