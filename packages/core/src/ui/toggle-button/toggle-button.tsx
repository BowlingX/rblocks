'use client'

import { type ComponentProps, type ReactNode, useCallback } from 'react'

import type { ComponentRenderFn, HTMLProps } from '@base-ui/react/use-render'

import { Toggle } from '@base-ui/react/toggle'
import { clsx } from 'clsx'

import styles from './styles.module.css'

interface ToggleButtonProps extends Omit<
  ComponentProps<typeof Toggle>,
  'children' | 'render'
> {
  /** Icon to display when not pressed */
  icon: ReactNode
  /** Icon to display when pressed (defaults to icon if not provided) */
  activeIcon?: ReactNode
  /** Additional class name */
  className?: string
  /** Accessible label for the button */
  'aria-label': string
}

function ToggleButton({
  icon,
  activeIcon,
  className,
  ...props
}: ToggleButtonProps) {
  const renderToggle = useCallback<
    ComponentRenderFn<HTMLProps<HTMLButtonElement>, Toggle.State>
  >(
    (renderProps, state) => (
      <button type="button" {...renderProps}>
        {state.pressed ? (activeIcon ?? icon) : icon}
      </button>
    ),
    [activeIcon, icon],
  )

  return (
    <Toggle
      className={clsx(styles['root'], className, {
        [styles['standalone']!]: !activeIcon,
      })}
      render={renderToggle}
      {...props}
    />
  )
}

export { ToggleButton, type ToggleButtonProps }
