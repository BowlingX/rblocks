/**
 * @param transformedElement the element that has `transform` applied
 */
export function getDomMatrix(transformedElement: HTMLElement) {
  const parentTransform = window.getComputedStyle(transformedElement).transform;

  return new DOMMatrix(parentTransform);
}
