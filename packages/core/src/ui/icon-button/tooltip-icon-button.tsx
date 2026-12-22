'use client'

import type { ComponentProps, ReactElement, ReactNode } from 'react'

import type { HotkeyChord } from '@tanstack/react-hotkeys'

import { WithTooltip } from '#ui/tooltip'

import { IconButton } from './icon-button.js'

interface TooltipIconButtonProps extends Pick<
  ComponentProps<typeof IconButton>,
  'size' | 'variant' | 'disabled' | 'onClick' | 'className'
> {
  /** Accessible name; also the tooltip unless `tooltip` says more */
  label: string
  icon: ReactNode
  /** Richer tooltip content, e.g. the label with a hint */
  tooltip?: ReactNode
  /** Keys shown next to the label in the tooltip */
  shortcut?: HotkeyChord
  /** Wraps the button in a composition parent such as `Toolbar.Button` */
  wrapTrigger?: (button: ReactElement) => ReactElement
}

/** An icon button whose accessible name doubles as its tooltip. */
export function TooltipIconButton({
  label,
  icon,
  tooltip,
  shortcut,
  wrapTrigger,
  ...buttonProps
}: TooltipIconButtonProps) {
  const button = (
    <IconButton aria-label={label} {...buttonProps}>
      {icon}
    </IconButton>
  )
  return (
    <WithTooltip
      label={tooltip ?? label}
      shortcut={shortcut}
      render={wrapTrigger ? wrapTrigger(button) : button}
    />
  )
}
