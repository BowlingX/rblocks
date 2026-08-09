/**
 * Clone a tree row into a clean drag preview (state attributes stripped),
 * mount it on the themed portal container, and schedule its removal. The caller
 * passes the returned clone to `dataTransfer.setDragImage`.
 */
export function createDragPreview(
  element: HTMLElement,
  portalContainer: HTMLElement | null,
  previewClass: string,
): HTMLElement {
  const clone = element.cloneNode(true) as HTMLElement

  delete clone.dataset['selected']
  delete clone.dataset['focused']
  delete clone.dataset['dragging']
  delete clone.dataset['dropTarget']

  clone.setAttribute('aria-hidden', 'true')
  clone.removeAttribute('id')
  clone.removeAttribute('role')

  clone.classList.add(previewClass)
  clone.style.width = `${element.offsetWidth}px`

  const mountTarget = portalContainer || document.body
  mountTarget.append(clone)

  requestAnimationFrame(() => {
    clone.remove()
  })

  return clone
}
