'use client'

import {
  type ComponentProps,
  type ReactElement,
  type ReactNode,
  useMemo,
} from 'react'

import { Tooltip } from '#ui/tooltip'

import { IconButton } from './icon-button.js'

interface TooltipIconButtonProps extends Pick<
  ComponentProps<typeof IconButton>,
  'size' | 'variant' | 'disabled' | 'onClick'
> {
  /** Accessible name; also the tooltip unless `tooltip` says more */
  label: string
  icon: ReactNode
  /** Richer tooltip content, e.g. the label with a hint */
  tooltip?: ReactNode
  /** Wraps the button in a composition parent such as `Toolbar.Button` */
  wrapTrigger?: (button: ReactElement) => ReactElement
}

/** An icon button whose accessible name doubles as its tooltip. */
export function TooltipIconButton({
  label,
  icon,
  tooltip,
  wrapTrigger,
  size,
  variant,
  disabled,
  onClick,
}: TooltipIconButtonProps) {
  const triggerProps = useMemo(() => {
    const button = (
      <IconButton
        aria-label={label}
        size={size}
        variant={variant}
        disabled={disabled}
        onClick={onClick}
      />
    )
    return { render: wrapTrigger ? wrapTrigger(button) : button }
  }, [label, size, variant, disabled, onClick, wrapTrigger])
  return (
    <Tooltip trigger={icon} triggerProps={triggerProps}>
      {tooltip ?? label}
    </Tooltip>
  )
}
