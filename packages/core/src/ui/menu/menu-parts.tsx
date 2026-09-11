'use client'

import type { ComponentProps, ReactNode } from 'react'

import { Menu as BaseMenu } from '@base-ui/react/menu'

import { usePortalContainer } from '#ui/theme'

import { menuItemSurface } from './item-surface.js'
import styles from './styles.module.css'

export interface PortalProps extends Omit<
  ComponentProps<typeof BaseMenu.Portal>,
  'container'
> {
  children: ReactNode
}

export function Portal({ children, ...props }: PortalProps) {
  const container = usePortalContainer()
  return (
    <BaseMenu.Portal container={container} {...props}>
      {children}
    </BaseMenu.Portal>
  )
}

export interface PositionerProps extends ComponentProps<
  typeof BaseMenu.Positioner
> {
  children: ReactNode
}

export function Positioner({
  children,
  className,
  sideOffset = 8,
  ...props
}: PositionerProps) {
  return (
    <BaseMenu.Positioner
      sideOffset={sideOffset}
      className={className ?? styles['positioner']}
      {...props}
    >
      {children}
    </BaseMenu.Positioner>
  )
}

export interface PopupProps extends ComponentProps<typeof BaseMenu.Popup> {
  children: ReactNode
}

export function Popup({ children, className, ...props }: PopupProps) {
  return (
    <BaseMenu.Popup className={className ?? styles['popup']} {...props}>
      {children}
    </BaseMenu.Popup>
  )
}

export interface ItemProps extends ComponentProps<typeof BaseMenu.Item> {
  /** Keyboard shortcut to display */
  shortcut?: string
  /** Leading icon, sized to the text */
  icon?: ReactNode
  /** `destructive` colors the item for delete-like actions. */
  tone?: 'default' | 'destructive'
  children: ReactNode
}

export function Item({
  children,
  shortcut,
  icon,
  tone,
  className,
  ...props
}: ItemProps) {
  return (
    <BaseMenu.Item
      className={className ?? menuItemSurface({ tone })}
      {...props}
    >
      <span className={styles['label']}>
        {icon ? <span className={styles['icon']}>{icon}</span> : null}
        {children}
      </span>
      {shortcut && <span className={styles['shortcut']}>{shortcut}</span>}
    </BaseMenu.Item>
  )
}

export interface SeparatorProps extends ComponentProps<
  typeof BaseMenu.Separator
> {}

export function Separator({ className, ...props }: SeparatorProps) {
  return (
    <BaseMenu.Separator
      className={className ?? styles['separator']}
      {...props}
    />
  )
}
