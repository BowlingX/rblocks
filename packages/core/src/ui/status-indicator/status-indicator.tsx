'use client'

import { cva, cx, type VariantProps } from 'cva'

import styles from './styles.module.css'

const statusIndicator = cva({
  base: styles['root'],
  variants: {
    tone: {
      idle: styles['toneIdle'],
      busy: styles['toneBusy'],
      ok: styles['toneOk'],
      warn: styles['toneWarn'],
    },
  },
  defaultVariants: { tone: 'idle' },
})

type StatusIndicatorVariants = VariantProps<typeof statusIndicator>

export type StatusTone = NonNullable<StatusIndicatorVariants['tone']>

export interface StatusIndicatorProps extends StatusIndicatorVariants {
  /** Visual tone — controls the dot color and animation. */
  tone: StatusTone
  /** Primary label, e.g. "Saved" or "Offline". */
  label: string
  /** Optional secondary text, rendered after a `·` separator. */
  detail?: string
  className?: string
}

/**
 * Compact status pill: a colored dot plus a label and optional detail.
 */
export function StatusIndicator({
  tone,
  label,
  detail,
  className,
}: StatusIndicatorProps) {
  return (
    <output
      className={cx(statusIndicator({ tone }), className)}
      aria-live="polite"
    >
      <span className={styles['dot']} aria-hidden="true" />
      <span className={styles['label']}>{label}</span>
      {detail && <span className={styles['detail']}>{detail}</span>}
    </output>
  )
}
