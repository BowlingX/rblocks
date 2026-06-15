import styles from './styles.module.css'

export const DRAG_TYPE_MOVE = 'application/x-blocks-move'
export const DRAG_TYPE_CREATE = 'application/x-blocks-create'
export const DRAG_TYPE_DOC_MOVE = 'application/x-blocks-doc-move'

export type DragSource = 'none' | 'internal' | 'create' | 'externalMove'

export function classifyDrag(
  types: readonly string[],
  isInternal: boolean,
  moveType: string = DRAG_TYPE_MOVE,
): DragSource {
  if (isInternal) return 'internal'
  if (types.includes(DRAG_TYPE_CREATE)) return 'create'
  if (types.includes(moveType)) return 'externalMove'
  return 'none'
}

export function readMoveSourceId(
  dataTransfer: DataTransfer,
  internalDraggedId: string | null,
  moveType: string = DRAG_TYPE_MOVE,
): string | null {
  if (internalDraggedId) return internalDraggedId
  return dataTransfer.getData(moveType) || null
}

export const acceptsDragTypes =
  (...accepted: string[]) =>
  (types: readonly string[]) =>
    accepted.some((type) => types.includes(type))

export const acceptNodeDrag = acceptsDragTypes(DRAG_TYPE_MOVE, DRAG_TYPE_CREATE)
export const acceptDocMoveDrag = acceptsDragTypes(DRAG_TYPE_DOC_MOVE)

export function createDragPreview(label: string) {
  const container = document.createElement('div')
  container.className = styles['dragPreviewContainer']!

  const preview = document.createElement('div')
  preview.className = styles['dragPreview']!
  preview.textContent = label

  container.append(preview)
  document.body.append(container)

  return container
}
