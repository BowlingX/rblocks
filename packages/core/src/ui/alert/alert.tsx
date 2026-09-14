'use client'

import type { ComponentProps, ReactNode } from 'react'

import { cva, type VariantProps } from 'cva'
import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react'

import styles from './styles.module.css'

const alert = cva({
  base: styles['root'],
  variants: {
    variant: {
      info: styles['variantInfo'],
      success: styles['variantSuccess'],
      warning: styles['variantWarning'],
      destructive: styles['variantDestructive'],
    },
    layout: {
      inline: undefined,
      banner: styles['banner'],
    },
  },
  defaultVariants: { variant: 'info', layout: 'inline' },
})

type AlertVariants = VariantProps<typeof alert>

const VARIANT_ICONS = {
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  destructive: CircleAlert,
} as const

export interface AlertProps
  extends Omit<ComponentProps<'div'>, 'title'>, AlertVariants {
  /** Optional bold heading rendered above the message */
  title?: ReactNode
}

/**
 * Inline callout for confirmations, hints and errors. Renders a variant icon
 * next to the message; destructive and warning alerts announce assertively.
 */
export function Alert({
  variant = 'info',
  layout,
  title,
  className,
  children,
  ...rest
}: AlertProps) {
  const IconComponent = VARIANT_ICONS[variant]
  const assertive = variant === 'destructive' || variant === 'warning'
  return (
    <div
      role={assertive ? 'alert' : 'status'}
      className={alert({ variant, layout, class: className })}
      {...rest}
    >
      <IconComponent className={styles['icon']} aria-hidden="true" />
      <div className={styles['content']}>
        {title && <div className={styles['title']}>{title}</div>}
        <div className={styles['message']}>{children}</div>
      </div>
    </div>
  )
}
