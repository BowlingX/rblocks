'use client'

import type { ComponentProps } from 'react'

import { Toolbar as BaseToolbar } from '@base-ui/react/toolbar'
import { cva, type VariantProps } from 'cva'

import styles from './styles.module.css'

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

export function Root({ className, variant, ...props }: ToolbarRootProps) {
  return (
    <BaseToolbar.Root
      className={toolbar({ variant, class: className })}
      {...props}
    />
  )
}
