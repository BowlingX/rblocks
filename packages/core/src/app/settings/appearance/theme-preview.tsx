import { cx } from 'cva'

import type { ThemeName } from '#ui/theme/color-schemes'

import { themeClassName } from '#ui/theme'

import styles from './theme-preview.module.css'

interface ThemePreviewProps {
  theme: ThemeName
  colorScheme: string
}

function SkeletonLines({ count }: { count: number }) {
  return Array.from({ length: count }, (_, index) => (
    <span key={index} className={styles['line']} />
  ))
}

/** A miniature of the editor chrome in one theme and color scheme. */
export function ThemePreview({ theme, colorScheme }: ThemePreviewProps) {
  return (
    <div
      className={cx(styles['root'], themeClassName(theme))}
      data-color-scheme={colorScheme}
    >
      <div className={styles['topbar']}>
        <span className={styles['logo']} />
        <span className={cx(styles['line'], styles['title'])} />
        <span className={styles['publish']} />
      </div>
      <div className={styles['body']}>
        <div className={styles['sidebar']}>
          <SkeletonLines count={4} />
        </div>
        <div className={styles['canvas']}>
          <div className={styles['page']}>
            <span className={cx(styles['line'], styles['heading'])} />
            <SkeletonLines count={3} />
          </div>
        </div>
        <div className={styles['sidebar']}>
          <SkeletonLines count={3} />
        </div>
      </div>
    </div>
  )
}
