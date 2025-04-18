// components/cms/HoverOverlay.tsx (Client Component)
'use client'

import React from 'react'

interface HoverOverlayProps {
  rect: DOMRect | null // The position and dimensions of the target element
  selectedNodeId?: string | null
}

const HoverOverlay: React.FC<HoverOverlayProps> = ({
  rect,
  selectedNodeId,
}) => {
  if (!rect) {
    return null // Don't render anything if there's no target rect
  }

  // Style the overlay
  const overlayStyle: React.CSSProperties = {
    position: 'fixed', // Position relative to the viewport
    width: `anchor-size(width)`,
    height: `anchor-size(height)`,
    bottom: `anchor(bottom)`,
    left: `anchor(left)`,
    positionAnchor: `--node-${selectedNodeId}`,
    border: '2px solid #a7c7e7', // A nice pastel blueish color (Baby Blue Eyes)
    // Or try: #b0e0e6 (Powder Blue), #add8e6 (Light Blue)
    borderRadius: '3px', // Slightly rounded corners
    pointerEvents: 'none', // IMPORTANT: Allow clicks/hovers to pass through to elements underneath
    zIndex: 999, // Ensure it's above most content but below the main EditLayer UI potentially
    boxSizing: 'border-box', // Include border in width/height calculation
  }

  return (
    <div style={overlayStyle}>
      {/* We can add handles or labels here later */}
    </div>
  )
}

export default HoverOverlay
