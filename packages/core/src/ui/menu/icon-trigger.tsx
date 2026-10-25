'use client'

import type { ComponentProps, ReactNode } from 'react'

import { Menu as BaseMenu } from '@base-ui/react/menu'

import { IconButton } from '#ui/icon-button'
import { WithTooltip } from '#ui/tooltip'

export interface IconTriggerProps<Payload = unknown>
  extends
    Omit<ComponentProps<typeof IconButton>, 'aria-label' | 'children'>,
    Pick<BaseMenu.Trigger.Props<Payload>, 'handle' | 'payload'> {
  /** Accessible name, also shown as the tooltip */
  label: string
  children: ReactNode
}

/** Icon-only menu trigger, e.g. a kebab; its label doubles as the tooltip. */
export function IconTrigger<Payload>({
  label,
  children,
  handle,
  payload,
  ...buttonProps
}: IconTriggerProps<Payload>) {
  return (
    <WithTooltip
      label={label}
      render={
        <BaseMenu.Trigger
          handle={handle}
          payload={payload}
          render={<IconButton aria-label={label} {...buttonProps} />}
        >
          {children}
        </BaseMenu.Trigger>
      }
    />
  )
}
