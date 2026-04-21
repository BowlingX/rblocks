'use client'

import type { ComponentProps, ReactNode } from 'react'

import { ContextMenu as BaseContextMenu } from '@base-ui/react/context-menu'
import { Menu as BaseMenu } from '@base-ui/react/menu'

import { usePortalContainer } from '#ui/theme'

import styles from './styles.module.css'

// Re-export base components for convenience
const Root = BaseMenu.Root
const Trigger = BaseMenu.Trigger
const SubmenuRoot = BaseMenu.SubmenuRoot
const SubmenuTrigger = BaseMenu.SubmenuTrigger

// Portal with automatic container resolution
interface PortalProps extends Omit<
  ComponentProps<typeof BaseMenu.Portal>,
  'container'
> {
  children: ReactNode
}

function Portal({ children, ...props }: PortalProps) {
  const container = usePortalContainer()
  return (
    <BaseMenu.Portal container={container} {...props}>
      {children}
    </BaseMenu.Portal>
  )
}

// Positioner with default styling
interface PositionerProps extends ComponentProps<typeof BaseMenu.Positioner> {
  children: ReactNode
}

function Positioner({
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

// Popup with default styling
interface PopupProps extends ComponentProps<typeof BaseMenu.Popup> {
  children: ReactNode
}

function Popup({ children, className, ...props }: PopupProps) {
  return (
    <BaseMenu.Popup className={className ?? styles['popup']} {...props}>
      {children}
    </BaseMenu.Popup>
  )
}

// Item with default styling and optional shortcut
interface ItemProps extends ComponentProps<typeof BaseMenu.Item> {
  /** Keyboard shortcut to display */
  shortcut?: string
  children: ReactNode
}

function Item({ children, shortcut, className, ...props }: ItemProps) {
  return (
    <BaseMenu.Item className={className ?? styles['item']} {...props}>
      <span>{children}</span>
      {shortcut && <span className={styles['shortcut']}>{shortcut}</span>}
    </BaseMenu.Item>
  )
}

// Separator with default styling
interface SeparatorProps extends ComponentProps<typeof BaseMenu.Separator> {}

function Separator({ className, ...props }: SeparatorProps) {
  return (
    <BaseMenu.Separator
      className={className ?? styles['separator']}
      {...props}
    />
  )
}

// Compound component export
export const Menu = {
  Root,
  Trigger,
  Portal,
  Positioner,
  Popup,
  Item,
  Separator,
  SubmenuRoot,
  SubmenuTrigger,
}

export const ContextMenu = {
  Root: BaseContextMenu.Root,
  Trigger: BaseContextMenu.Trigger,
  Portal,
  Positioner,
  Popup,
  Item,
  Separator,
  SubmenuRoot,
  SubmenuTrigger,
}

export type {
  PortalProps,
  PositionerProps,
  PopupProps,
  ItemProps,
  SeparatorProps,
}
