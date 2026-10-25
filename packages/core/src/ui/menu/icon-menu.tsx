'use client'

import type { ReactNode } from 'react'

import { Menu as BaseMenu } from '@base-ui/react/menu'

import { type IconTriggerProps, IconTrigger } from './icon-trigger.js'
import {
  Popup,
  Portal,
  Positioner,
  type PositionerProps,
} from './menu-parts.js'
import { useSharedMenu } from './shared-menu.js'

export interface IconMenuProps extends Omit<
  IconTriggerProps,
  'children' | 'handle' | 'payload'
> {
  /** The trigger's icon */
  icon: ReactNode
  align?: PositionerProps['align']
  /** The menu items */
  children: ReactNode
}

/** Icon-triggered menu, e.g. a row kebab; inside a `SharedMenu` it opens that menu instead of mounting its own. */
export function IconMenu({
  icon,
  align,
  children,
  ...triggerProps
}: IconMenuProps) {
  const shared = useSharedMenu()
  const popup = (
    <Portal>
      <Positioner align={align}>
        <Popup>{children}</Popup>
      </Positioner>
    </Portal>
  )
  const trigger = (
    <IconTrigger handle={shared ?? undefined} payload={popup} {...triggerProps}>
      {icon}
    </IconTrigger>
  )
  if (shared) return trigger
  return (
    <BaseMenu.Root>
      {trigger}
      {popup}
    </BaseMenu.Root>
  )
}
