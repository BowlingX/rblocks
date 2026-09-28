'use client'

import { Fragment, type ReactNode } from 'react'

import type { Hotkey } from '@tanstack/react-hotkeys'

import { Menu as BaseMenu } from '@base-ui/react/menu'
import { Menubar as BaseMenubar } from '@base-ui/react/menubar'
import { cx } from 'cva'

import { Menu } from '#ui/menu'
import { menuItemHighlight } from '#ui/shared/menu-item-highlight.js'
import { menuItemRow } from '#ui/shared/menu-item-row.js'
import { WithTooltip } from '#ui/tooltip'

import styles from './styles.module.css'

interface MenubarMenuItem {
  /** Display label for the menu item */
  label: string
  /** Keyboard shortcut to display, e.g. `Mod+Shift+Z` */
  shortcut?: Hotkey
  /** Click handler */
  onClick?: () => void
  /** Whether the item is disabled */
  disabled?: boolean
  /** Whether to render a separator before this item */
  separator?: boolean
  /** Nested submenu items */
  items?: MenubarMenuItem[]
}

interface MenubarMenu {
  /** Label for the trigger; its accessible name and tooltip when `trigger` is set */
  label: string
  /** Renders in place of the label, e.g. a logo */
  trigger?: ReactNode
  /** Items in this menu */
  items: MenubarMenuItem[]
}

interface MenubarProps {
  /** Array of menus to render */
  menus: MenubarMenu[]
  /** Additional class name */
  className?: string
}

function MenuItemContent({ item }: { item: MenubarMenuItem }) {
  if (item.items && item.items.length > 0) {
    return (
      <Menu.SubmenuRoot>
        <BaseMenu.SubmenuTrigger
          className={cx(
            menuItemRow(),
            menuItemHighlight(),
            styles['submenuTrigger'],
          )}
        >
          <span>{item.label}</span>
          <span className={styles['submenuArrow']}>›</span>
        </BaseMenu.SubmenuTrigger>
        <Menu.Portal>
          <Menu.Positioner sideOffset={4} alignOffset={-4} side="right">
            <Menu.Popup>
              {item.items.map((subItem) => (
                <Fragment key={subItem.label}>
                  {subItem.separator && <Menu.Separator />}
                  <MenuItemContent item={subItem} />
                </Fragment>
              ))}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.SubmenuRoot>
    )
  }

  return (
    <Menu.Item
      disabled={item.disabled}
      onClick={item.onClick}
      shortcut={item.shortcut}
    >
      {item.label}
    </Menu.Item>
  )
}

function MenubarTrigger({ menu }: { menu: MenubarMenu }) {
  if (!menu.trigger) {
    return (
      <Menu.Trigger className={styles['trigger']}>{menu.label}</Menu.Trigger>
    )
  }
  return (
    <WithTooltip
      label={menu.label}
      render={
        <Menu.Trigger
          className={cx(styles['trigger'], styles['slot'])}
          aria-label={menu.label}
        >
          {menu.trigger}
        </Menu.Trigger>
      }
    />
  )
}

function Menubar({ menus, className }: MenubarProps) {
  return (
    <BaseMenubar className={cx(styles['root'], className)}>
      {menus.map((menu) => (
        <Menu.Root key={menu.label}>
          <MenubarTrigger menu={menu} />
          <Menu.Portal>
            <Menu.Positioner sideOffset={4}>
              <Menu.Popup>
                {menu.items.map((item) => (
                  <Fragment key={item.label}>
                    {item.separator && <Menu.Separator />}
                    <MenuItemContent item={item} />
                  </Fragment>
                ))}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))}
    </BaseMenubar>
  )
}

export { Menubar, type MenubarProps, type MenubarMenu, type MenubarMenuItem }
