import type { ThemeName } from './color-schemes/index.js'

import styles from './blocks.module.css'

/** Pins a subtree to one theme, e.g. for a preview of the other one. */
export function themeClassName(theme: ThemeName) {
  return styles[theme]
}
