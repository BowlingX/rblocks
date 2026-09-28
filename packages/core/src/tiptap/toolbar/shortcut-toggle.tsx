'use client'

import type { ReactNode } from 'react'

import { useIntl } from 'react-intl'

import type { ShortcutDefinition } from '#ui/shortcuts'

import { ToggleButton } from '#ui/toggle-button'
import { ToggleGroup } from '#ui/toggle-group'
import { Toolbar } from '#ui/toolbar'

import { ToolbarTooltip } from './toolbar-tooltip.js'

interface ShortcutToggleProps {
  /** Supplies the accessible label and the tooltip's keys. */
  shortcut: ShortcutDefinition
  icon: ReactNode
  disabled: boolean
  /** Makes this an item of the surrounding `ToggleGroup`, which owns the pressed state */
  value?: string
  pressed?: boolean
  onPressedChange?: () => void
}

/** A toolbar toggle named by a catalog shortcut, showing its keys in the tooltip. */
export function ShortcutToggle({
  shortcut,
  icon,
  disabled,
  value,
  pressed,
  onPressedChange,
}: ShortcutToggleProps) {
  const intl = useIntl()
  const label = intl.formatMessage(shortcut.label)
  const toggle =
    value === undefined ? (
      <ToggleButton
        icon={icon}
        aria-label={label}
        pressed={pressed}
        disabled={disabled}
        onPressedChange={onPressedChange}
      />
    ) : (
      <ToggleGroup.Item
        value={value}
        icon={icon}
        aria-label={label}
        disabled={disabled}
      />
    )
  return (
    <ToolbarTooltip
      label={label}
      shortcut={shortcut.keys}
      render={<Toolbar.Button render={toggle} />}
    />
  )
}
