'use client'

import type { ComponentProps } from 'react'

import { Toolbar as BaseToolbar } from '@base-ui/react/toolbar'
import { cva, type VariantProps } from 'cva'

import { TooltipSideOffset } from '#ui/tooltip'

import styles from './styles.module.css'

/** The tooltip gap plus the toolbar's padding and border, so tooltips float clear of the bar. */
const TOOLTIP_OFFSET = 19

const toolbar = cva({
  base: styles['root'],
  variants: {
    /** `raised` floats over content; `flat` sits inside a panel of its own. */
    variant: {
      raised: styles['raised'],
      flat: '',
    },
  },
  defaultVariants: { variant: 'raised' },
})

export interface ToolbarRootProps
  extends
    ComponentProps<typeof BaseToolbar.Root>,
    VariantProps<typeof toolbar> {}

export function Root({
  className,
  variant,
  children,
  ...props
}: ToolbarRootProps) {
  return (
    <BaseToolbar.Root
      className={toolbar({ variant, class: className })}
      {...props}
    >
      <TooltipSideOffset value={TOOLTIP_OFFSET}>{children}</TooltipSideOffset>
    </BaseToolbar.Root>
  )
}
