import styles from './styles.module.css'

/**
 * `mountTarget` should be the ThemeProvider portal container so the preview
 * resolves theme tokens against the editor's own color scheme rather than
 * the host page root, which the editor does not control.
 */
export function createDragPreview(label: string, mountTarget?: Element | null) {
  const preview = document.createElement('div')
  preview.className = styles['dragPreview']!
  preview.textContent = label
  ;(mountTarget ?? document.body).append(preview)

  return preview
}
