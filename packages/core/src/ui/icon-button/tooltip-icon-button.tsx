'use client'

import { type ComponentProps, type ReactNode, useMemo } from 'react'

import { Tooltip } from '#ui/tooltip'

import { IconButton } from './icon-button.js'

interface TooltipIconButtonProps extends Pick<
  ComponentProps<typeof IconButton>,
  'size' | 'variant' | 'disabled' | 'onClick'
> {
  /** Accessible name, shown as the tooltip */
  label: string
  icon: ReactNode
}

/** An icon button whose accessible name doubles as its tooltip. */
export function TooltipIconButton({
  label,
  icon,
  size,
  variant,
  disabled,
  onClick,
}: TooltipIconButtonProps) {
  const triggerProps = useMemo(
    () => ({
      render: (
        <IconButton
          aria-label={label}
          size={size}
          variant={variant}
          disabled={disabled}
          onClick={onClick}
        />
      ),
    }),
    [label, size, variant, disabled, onClick],
  )
  return (
    <Tooltip trigger={icon} triggerProps={triggerProps}>
      {label}
    </Tooltip>
  )
}
