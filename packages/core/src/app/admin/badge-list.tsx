'use client'

import { Badge } from '#ui/badge'

import styles from './styles.module.css'

export interface BadgeListProps {
  values: readonly string[]
  /** Badges shown before the rest collapses into a "+N" badge. */
  visible?: number
}

/** Compact badge row for grid cells; everything past `visible` folds into one badge with the full list as its tooltip. */
export function BadgeList({ values, visible = 2 }: BadgeListProps) {
  const shown = values.slice(0, visible)
  const rest = values.slice(visible)
  return (
    <span className={styles['badges']} title={values.join(', ')}>
      {shown.map((value) => (
        <Badge key={value} shape="pill">
          {value}
        </Badge>
      ))}
      {rest.length > 0 ? <Badge shape="pill">+{rest.length}</Badge> : null}
    </span>
  )
}
