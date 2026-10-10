'use client'

import { memo } from 'react'

import { cva, cx, type VariantProps } from 'cva'

import { WithTooltip, tooltipTriggerClassName } from '#ui/tooltip'
import { VisuallyHidden } from '#ui/visually-hidden'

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
})

export type StatusTone = NonNullable<
  VariantProps<typeof statusIndicator>['tone']
>

export interface StatusIndicatorProps {
  /** Visual tone; controls the dot color and animation. */
  tone: StatusTone
  /** Primary label, e.g. "Saved" or "Offline". */
  label: string
  /** Optional secondary line. */
  detail?: string
  className?: string
}

/** A colored status dot; label and detail show in its tooltip. */
export const StatusIndicator = memo(function StatusIndicator({
  tone,
  label,
  detail,
  className,
}: StatusIndicatorProps) {
  const text = detail ? (
    <>
      <span>{label}</span> <span className={styles['detail']}>{detail}</span>
    </>
  ) : (
    label
  )
  return (
    <WithTooltip
      label={text}
      render={
        <button
          type="button"
          className={cx(
            statusIndicator({ tone }),
            tooltipTriggerClassName,
            className,
          )}
        >
          <span className={styles['dot']} aria-hidden="true" />
          <VisuallyHidden render={<output aria-live="polite" />}>
            {text}
          </VisuallyHidden>
        </button>
      }
    />
  )
})
