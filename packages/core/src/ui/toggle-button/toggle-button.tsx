'use client'

import { Toggle } from '@base-ui/react/toggle'
import clsx from 'clsx'
import type { ComponentProps, ReactNode } from 'react'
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
  return (
    <Toggle
      className={clsx(styles['root'], className, {
        [styles['standalone']!]: !activeIcon,
      })}
      render={(renderProps, state) => (
        <button type="button" {...renderProps}>
          {state.pressed ? (activeIcon ?? icon) : icon}
        </button>
      )}
      {...props}
    />
  )
}

export { ToggleButton, type ToggleButtonProps }
