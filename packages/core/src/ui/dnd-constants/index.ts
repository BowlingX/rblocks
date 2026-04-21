import styles from './styles.module.css'

export const DRAG_TYPE_MOVE = 'application/x-blocks-move'
export const DRAG_TYPE_CREATE = 'application/x-blocks-create'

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
