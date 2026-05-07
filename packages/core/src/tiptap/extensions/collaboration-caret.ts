import styles from './collaboration-caret.module.css'

// TODO: Handle color generation based on actual user ID

interface CollabUser {
  name: string
  color: string
}

/** Random color assigned once per session for collaboration cursors. */
export const SESSION_COLOR = `#${Math.floor(Math.random() * 16777215).toString(16)}`

/** Custom cursor renderer using scoped CSS module class names. */
export function renderCollabCaret(user: CollabUser) {
  const cursor = document.createElement('span')
  cursor.className = styles['cursor']!
  cursor.style.setProperty('--blocks-collab-color', user.color)

  const label = document.createElement('div')
  label.className = styles['label']!
  label.textContent = user.name

  cursor.append(label)
  return cursor
}

/** Selection highlight with 20 % opacity of the user's color. */
export function renderCollabSelection(user: CollabUser) {
  return {
    class: styles['selection'],
    style: `--blocks-collab-color: ${user.color}`,
  }
}
