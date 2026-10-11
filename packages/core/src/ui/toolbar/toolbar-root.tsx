'use client'

import type { ComponentProps } from 'react'

import { Toolbar as BaseToolbar } from '@base-ui/react/toolbar'
import { cva, type VariantProps } from 'cva'

import { TooltipSideOffset } from '#ui/tooltip'

import styles from './styles.module.css'

/** The tooltip gap plus the toolbar's padding and border, so tooltips float clear of the bar. */
const TOOLTIP_OFFSET = { md: 19, sm: 13 }

const toolbar = cva({
  base: styles['root'],
  variants: {
    /** `raised` floats over content; `flat` sits inside a panel of its own. */
    variant: {
      raised: styles['raised'],
      flat: '',
    },
    /** `sm` tightens padding and gaps, e.g. for a toolbar pinned to a canvas selection. */
    size: {
      md: '',
      sm: styles['sm'],
    },
  },
  defaultVariants: { variant: 'raised', size: 'md' },
})

export interface ToolbarRootProps
  extends
    ComponentProps<typeof BaseToolbar.Root>,
    VariantProps<typeof toolbar> {}

export function Root({
  className,
  variant,
  size = 'md',
  children,
  ...props
}: ToolbarRootProps) {
  return (
    <BaseToolbar.Root
      className={toolbar({ variant, size, class: className })}
      {...props}
    >
      <TooltipSideOffset value={TOOLTIP_OFFSET[size]}>
        {children}
      </TooltipSideOffset>
    </BaseToolbar.Root>
  )
}
