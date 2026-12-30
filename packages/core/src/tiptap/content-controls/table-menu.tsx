'use client'

import { memo, useCallback } from 'react'

import type { TableCommand } from '#tiptap/table'

import { ColorSwatch } from '#ui/form/color-picker'
import { Menu } from '#ui/menu'

import type { TableMenuItem } from './table-menu-items.js'

interface CommandProps {
  item: Extract<TableMenuItem, { type: 'command' }>
  onCommand: (command: TableCommand) => void
}

function CommandItem({ item, onCommand }: CommandProps) {
  const { label, icon: Icon, swatch, isDisabled, isDestructive, command } = item
  const handleClick = useCallback(
    () => onCommand(command),
    [onCommand, command],
  )
  return (
    <Menu.Item
      icon={Icon ? <Icon /> : <ColorSwatch color={swatch ?? null} />}
      tone={isDestructive ? 'destructive' : 'default'}
      disabled={isDisabled}
      onClick={handleClick}
    >
      {label}
    </Menu.Item>
  )
}

interface ToggleProps {
  item: Extract<TableMenuItem, { type: 'toggle' }>
  onCommand: (command: TableCommand) => void
}

function ToggleItem({ item, onCommand }: ToggleProps) {
  const { label, isOn, command } = item
  const handleChange = useCallback(
    () => onCommand(command),
    [onCommand, command],
  )
  return (
    <Menu.CheckboxItem checked={isOn} onCheckedChange={handleChange}>
      {label}
    </Menu.CheckboxItem>
  )
}

interface TableMenuProps {
  items: readonly TableMenuItem[]
  onCommand: (command: TableCommand) => void
}

/** The items of a menu of table commands. */
export const TableMenu = memo(function TableMenu({
  items,
  onCommand,
}: TableMenuProps) {
  return items.map((item) => {
    switch (item.type) {
      case 'command':
        return (
          <CommandItem key={item.label} item={item} onCommand={onCommand} />
        )
      case 'toggle':
        return <ToggleItem key={item.label} item={item} onCommand={onCommand} />
      case 'submenu':
        return (
          <Menu.Submenu
            key={item.label}
            label={item.label}
            icon={<item.icon />}
          >
            <TableMenu items={item.items} onCommand={onCommand} />
          </Menu.Submenu>
        )
      default:
        return <Menu.Separator key={item.key} />
    }
  })
})
