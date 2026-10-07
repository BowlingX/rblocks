import { cx } from 'cva'
import { Moon, Sun } from 'lucide-react'

import styles from './color-scheme-swatch.module.css'

/** The light and dark primary color of a color scheme side by side. */
export function ColorSchemeSwatch({ colorScheme }: { colorScheme: string }) {
  return (
    <div className={styles['root']} data-color-scheme={colorScheme}>
      <span className={cx(styles['orb'], styles['light'])}>
        <Sun className={styles['badge']} />
      </span>
      <span className={cx(styles['orb'], styles['dark'])}>
        <Moon className={styles['badge']} />
      </span>
    </div>
  )
}
