'use client'

import type { ComponentProps } from 'react'

import { cva, cx, type VariantProps } from 'cva'

import { truncate } from '#ui/shared/truncate.js'

import styles from './styles.module.css'

const badge = cva({
  base: cx(truncate(), styles['root']),
  variants: {
    variant: {
      neutral: styles['variantNeutral'],
      info: styles['variantInfo'],
      success: styles['variantSuccess'],
      warning: styles['variantWarning'],
      destructive: styles['variantDestructive'],
    },
    shape: {
      square: '',
      pill: styles['shapePill'],
    },
    solid: {
      true: styles['solid'],
      false: '',
    },
  },
  defaultVariants: { variant: 'neutral', shape: 'square', solid: false },
})

type BadgeVariants = VariantProps<typeof badge>

export interface BadgeProps extends ComponentProps<'span'>, BadgeVariants {}

/**
 * Compact label pill for statuses and counts. Variants tint the background and
 * text via the design-system severity tokens. Use `shape="pill"` for rounded
 * count indicators and `solid` for an opaque fill on tinted surfaces.
 */
export function Badge({
  variant = 'neutral',
  shape,
  solid,
  className,
  ...rest
}: BadgeProps) {
  return (
    <span
      className={badge({ variant, shape, solid, class: className })}
      {...rest}
    />
  )
}
