'use client'

import type { ComponentProps, ReactNode } from 'react'

import type { HotkeyChord } from '@tanstack/react-hotkeys'

import { Menu as BaseMenu } from '@base-ui/react/menu'
import { Check, ChevronRight } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { ShortcutDefinition } from '#ui/shortcuts'

import { Shortcut } from '#ui/kbd'
import { usePortalContainer } from '#ui/theme'

import { menuItemSurface } from './item-surface.js'
import styles from './styles.module.css'

export interface PortalProps extends ComponentProps<typeof BaseMenu.Portal> {
  children: ReactNode
}

export function Portal({ children, container, ...props }: PortalProps) {
  const themeContainer = usePortalContainer()
  return (
    <BaseMenu.Portal container={container ?? themeContainer} {...props}>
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

function ItemLabel({
  icon,
  children,
}: {
  icon?: ReactNode
  children: ReactNode
}) {
  return (
    <span className={styles['label']}>
      {icon ? <span className={styles['icon']}>{icon}</span> : null}
      {children}
    </span>
  )
}

export interface ItemProps extends ComponentProps<typeof BaseMenu.Item> {
  /** Keyboard shortcut to display, e.g. `Mod+Shift+Z` */
  shortcut?: HotkeyChord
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
      <ItemLabel icon={icon}>{children}</ItemLabel>
      {shortcut && <Shortcut keys={shortcut} className={styles['shortcut']} />}
    </BaseMenu.Item>
  )
}

export interface CheckboxItemProps extends Omit<
  ComponentProps<typeof BaseMenu.CheckboxItem>,
  'className'
> {
  children: ReactNode
}

/** An item with a check while it is on; choosing it closes the menu. */
export function CheckboxItem({
  children,
  closeOnClick = true,
  ...props
}: CheckboxItemProps) {
  return (
    <BaseMenu.CheckboxItem
      className={menuItemSurface()}
      closeOnClick={closeOnClick}
      {...props}
    >
      <span className={styles['label']}>
        <span className={styles['icon']}>
          <BaseMenu.CheckboxItemIndicator
            keepMounted
            className={styles['check']}
          >
            <Check />
          </BaseMenu.CheckboxItemIndicator>
        </span>
        {children}
      </span>
    </BaseMenu.CheckboxItem>
  )
}

export interface SubmenuProps
  extends
    Pick<PortalProps, 'container'>,
    Pick<PositionerProps, 'positionMethod'> {
  /** Label of the row that opens the submenu */
  label: ReactNode
  /** Leading icon, sized like an item icon */
  icon?: ReactNode
  disabled?: boolean
  children: ReactNode
}

/** A row styled like `Item` that opens its children in a menu beside it. */
export function Submenu({
  label,
  icon,
  disabled,
  container,
  positionMethod,
  children,
}: SubmenuProps) {
  return (
    <BaseMenu.SubmenuRoot>
      <BaseMenu.SubmenuTrigger
        className={menuItemSurface()}
        disabled={disabled}
      >
        <ItemLabel icon={icon}>{label}</ItemLabel>
        <ChevronRight className={styles['submenuArrow']} aria-hidden />
      </BaseMenu.SubmenuTrigger>
      <Portal container={container}>
        <Positioner
          side="right"
          sideOffset={4}
          alignOffset={-4}
          positionMethod={positionMethod}
        >
          <Popup>{children}</Popup>
        </Positioner>
      </Portal>
    </BaseMenu.SubmenuRoot>
  )
}

export interface ShortcutItemProps extends Omit<
  ItemProps,
  'shortcut' | 'children'
> {
  /** Catalog entry supplying the label and the displayed keys */
  shortcut: ShortcutDefinition
}

/** An item labelled and annotated by a shortcut catalog entry. */
export function ShortcutItem({ shortcut, ...props }: ShortcutItemProps) {
  const intl = useIntl()
  return (
    <Item shortcut={shortcut.keys} {...props}>
      {intl.formatMessage(shortcut.label)}
    </Item>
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
