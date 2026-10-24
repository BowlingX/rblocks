import { type AwarenessUser, collabColor } from '#sync/awareness-user.js'

import styles from './collaboration-caret.module.css'

export function collabCaretAnchorName(clientId: number) {
  return `--blocks-collab-caret-${clientId}`
}

// The name flag renders in RemoteCaretFlags, anchored to the bar via
// anchor-name, so overflow-hidden node styles cannot clip it.
export function renderCollabCaret(user: AwarenessUser, clientId: number) {
  const cursor = document.createElement('span')
  cursor.className = styles['cursor']!
  cursor.style.setProperty('--blocks-collab-color', collabColor(user))
  cursor.style.setProperty('anchor-name', collabCaretAnchorName(clientId))
  return cursor
}

export function renderCollabSelection(user: AwarenessUser) {
  return {
    class: styles['selection'],
    style: `--blocks-collab-color: ${collabColor(user)}`,
  }
}
