export function transformIframeCoordinatesToParent(
  iframeElement: HTMLElement,
  parentDiv: HTMLElement,
) {
  // Get the iframe's position relative to the viewport
  const iframeRect = iframeElement.getBoundingClientRect()

  // Get the parent div's position relative to the viewport
  const parentRect = parentDiv.getBoundingClientRect()

  // Get the computed transform of the parent div
  const parentTransform = window.getComputedStyle(
    parentDiv.firstChild,
  ).transform

  // Extract the transform matrix values
  const matrix = new DOMMatrix(parentTransform)

  const offset = new DOMPoint(
    iframeRect.left + parentRect.left,
    iframeRect.top + parentRect.top,
  )

  // Apply the inverse transform to the absolute coordinates to get coordinates
  // in the parent's untransformed space
  const transformedOffset = offset.matrixTransform(matrix.inverse())
  // Apply the inverse transform to get the correct coordinates
  return { offset: transformedOffset, matrix }
}
