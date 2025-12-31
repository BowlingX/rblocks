export const createSvgPlaceholder = (
  width: number,
  height: number,
  options?: {
    backgroundColor?: string
    borderColor?: string
    borderWidth?: number
    borderRadius?: number
    opacity?: number
    showGrid?: boolean
    showHandle?: boolean
    handleColor?: string
  },
) => {
  // Default options
  const {
    backgroundColor = '#3b82f6', // Blue color
    borderColor = '#1d4ed8', // Darker blue
    borderWidth = 2,
    borderRadius = 4,
    opacity = 0.7,
    showGrid = true,
    showHandle = true,
    handleColor = '#ffffff',
  } = options || {}

  // Create the base SVG
  let svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">`

  // Add a semi-transparent background with border
  svg += `<rect 
    x="${borderWidth / 2}" 
    y="${borderWidth / 2}" 
    width="${width - borderWidth}" 
    height="${height - borderWidth}" 
    rx="${borderRadius}" 
    fill="${backgroundColor}" 
    fill-opacity="${opacity}" 
    stroke="${borderColor}" 
    stroke-width="${borderWidth}"
  />`

  // Add grid pattern if requested
  if (showGrid && width > 20 && height > 20) {
    const gridSize = Math.min(width, height) / 10
    svg += `<defs>
      <pattern id="grid" width="${gridSize}" height="${gridSize}" patternUnits="userSpaceOnUse">
        <path d="M ${gridSize} 0 L 0 0 0 ${gridSize}" fill="none" stroke="${borderColor}" stroke-opacity="0.3" stroke-width="1"/>
      </pattern>
    </defs>
    <rect 
      x="${borderWidth}" 
      y="${borderWidth}" 
      width="${width - borderWidth * 2}" 
      height="${height - borderWidth * 2}" 
      fill="url(#grid)" 
    />`
  }

  // Add drag handle if requested
  if (showHandle && width > 30 && height > 30) {
    const handleWidth = Math.min(width / 4, 20)
    const handleHeight = Math.min(height / 4, 20)
    const handleX = width - handleWidth - borderWidth * 2
    const handleY = height - handleHeight - borderWidth * 2

    svg += `<rect 
      x="${handleX}" 
      y="${handleY}" 
      width="${handleWidth}" 
      height="${handleHeight}" 
      fill="${handleColor}" 
      fill-opacity="0.5" 
      rx="2"
    />`

    // Add handle lines
    const lineSpacing = handleHeight / 4
    for (let i = 1; i <= 3; i++) {
      svg += `<line 
        x1="${handleX + 3}" 
        y1="${handleY + i * lineSpacing}" 
        x2="${handleX + handleWidth - 3}" 
        y2="${handleY + i * lineSpacing}" 
        stroke="${borderColor}" 
        stroke-width="2" 
        stroke-linecap="round"
      />`
    }
  }

  svg += '</svg>'
  return svg
}

export const createDragImageFromSvg = (svgString: string): HTMLImageElement => {
  const img = new Image()
  const encodedSvg = encodeURIComponent(svgString)
  img.src = `data:image/svg+xml;charset=utf-8,${encodedSvg}`
  img.style = 'position: fixed;top: -100vh;left: -100vw;pointer-events: none;'
  return img
}
