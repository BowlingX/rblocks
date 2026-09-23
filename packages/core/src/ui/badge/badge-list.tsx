'use client'

import styles from './badge-list.module.css'
import { Badge } from './badge.js'

const VISIBLE = 2

/** Compact badge row for grid cells; everything past the first two folds into one badge with the full list as its tooltip. */
export function BadgeList({ values }: { values: readonly string[] }) {
  const shown = values.slice(0, VISIBLE)
  const rest = values.slice(VISIBLE)
  return (
    <span className={styles['badges']} title={values.join(', ')}>
      {shown.map((value) => (
        <Badge key={value}>{value}</Badge>
      ))}
      {rest.length > 0 ? (
        <Badge className={styles['count']}>+{rest.length}</Badge>
      ) : null}
    </span>
  )
}
