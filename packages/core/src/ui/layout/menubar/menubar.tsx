'use client'

import { Fragment, type ReactNode } from 'react'

import { Menu as BaseMenu } from '@base-ui/react/menu'
import { Menubar as BaseMenubar } from '@base-ui/react/menubar'
import { cx } from 'cva'

import { Menu } from '#ui/menu'
import { menuItemHighlight } from '#ui/shared/menu-item-highlight.js'
import { menuItemRow } from '#ui/shared/menu-item-row.js'

import styles from './styles.module.css'

interface MenubarMenuItem {
  /** Display label for the menu item */
  label: string
  /** Keyboard shortcut to display */
  shortcut?: string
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
  /** Label for the trigger, and its accessible name when `trigger` is set */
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

function Menubar({ menus, className }: MenubarProps) {
  return (
    <BaseMenubar className={cx(styles['root'], className)}>
      {menus.map((menu) => (
        <Menu.Root key={menu.label}>
          <Menu.Trigger
            className={cx(styles['trigger'], menu.trigger && styles['slot'])}
            aria-label={menu.trigger ? menu.label : undefined}
          >
            {menu.trigger ?? menu.label}
          </Menu.Trigger>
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
