'use client'

import type { ComponentProps } from 'react'

import { cva, type VariantProps } from 'cva'

import { Indicator } from './progress-indicator.js'
import { Track } from './progress-track.js'
import styles from './styles.module.css'

const bar = cva({
  variants: {
    size: {
      sm: styles['sizeSm'],
      md: styles['sizeMd'],
    },
    tone: {
      default: '',
      destructive: styles['toneDestructive'],
    },
  },
  defaultVariants: { size: 'sm', tone: 'default' },
})

type BarVariants = VariantProps<typeof bar>

export interface BarProps extends ComponentProps<typeof Track>, BarVariants {}

export function Bar({ size, tone, className, ...rest }: BarProps) {
  return (
    <Track className={bar({ size, tone, class: className })} {...rest}>
      <Indicator />
    </Track>
  )
}
