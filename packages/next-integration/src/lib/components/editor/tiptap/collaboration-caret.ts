import type { DecorationAttrs } from '@tiptap/pm/view';
import styles from './collaboration-caret.module.css';

/** Random color assigned once per session for collaboration cursors. */
export const SESSION_COLOR = `hsl(${Math.floor(Math.random() * 360)}, 70%, 50%)`;

/** Custom cursor renderer using scoped CSS module class names. */
export function renderCollabCaret(user: Record<string, string>): HTMLElement {
  const cursor = document.createElement('span');
  cursor.className = styles.cursor;
  cursor.style.borderColor = user.color;

  const label = document.createElement('div');
  label.className = styles.label;
  label.style.backgroundColor = user.color;
  label.textContent = user.name;

  cursor.append('\u2060', label, '\u2060');
  return cursor;
}

/** Selection highlight with 20 % opacity of the user's color. */
export function renderCollabSelection(
  user: Record<string, string>,
): DecorationAttrs {
  return { style: `background-color: ${user.color}33` };
}
