'use client'

import type { ComponentProps, ReactNode } from 'react'

import { Menu as BaseMenu } from '@base-ui/react/menu'

import { IconButton } from '#ui/icon-button'
import { WithTooltip } from '#ui/tooltip'

export interface IconTriggerProps extends Omit<
  ComponentProps<typeof IconButton>,
  'aria-label' | 'children'
> {
  /** Accessible name, also shown as the tooltip */
  label: string
  children: ReactNode
}

/** Icon-only menu trigger, e.g. a kebab; its label doubles as the tooltip. */
export function IconTrigger({
  label,
  children,
  ...buttonProps
}: IconTriggerProps) {
  return (
    <WithTooltip
      label={label}
      render={
        <BaseMenu.Trigger
          render={<IconButton aria-label={label} {...buttonProps} />}
        >
          {children}
        </BaseMenu.Trigger>
      }
    />
  )
}
