'use client'

import {
  type ReactElement,
  type ReactNode,
  memo,
  useCallback,
  useMemo,
} from 'react'

import { TooltipIconButton } from '#ui/icon-button'
import { ToggleButton } from '#ui/toggle-button'
import { Toolbar } from '#ui/toolbar'
import { Tooltip } from '#ui/tooltip'

import styles from './styles.module.css'

function TooltipBody({ title, hint }: { title: string; hint?: string }) {
  return (
    <>
      {title}
      {hint ? <span className={styles['tooltipHint']}>{hint}</span> : null}
    </>
  )
}

interface ToolbarActionProps {
  label: string
  /** Extra explanation shown under the label in the tooltip. */
  hint?: string
  icon: ReactNode
  onClick: () => void
  disabled?: boolean
}

export const ToolbarAction = memo(function ToolbarAction({
  label,
  hint,
  icon,
  onClick,
  disabled,
}: ToolbarActionProps) {
  const wrapTrigger = useCallback(
    (button: ReactElement) => (
      <Toolbar.Button disabled={disabled} render={button} />
    ),
    [disabled],
  )
  return (
    <TooltipIconButton
      label={label}
      icon={icon}
      size="md"
      disabled={disabled}
      onClick={onClick}
      wrapTrigger={wrapTrigger}
      tooltip={<TooltipBody title={label} hint={hint} />}
    />
  )
})

interface ToolbarToggleProps {
  /** Stable accessible name; `aria-pressed` carries the state. */
  label: string
  /** Tooltip heading, which may describe the current state. */
  title?: string
  hint?: string
  icon: ReactNode
  activeIcon?: ReactNode
  pressed: boolean
  onPressedChange: (pressed: boolean) => void
  disabled?: boolean
}

export const ToolbarToggle = memo(function ToolbarToggle({
  label,
  title,
  hint,
  icon,
  activeIcon,
  pressed,
  onPressedChange,
  disabled,
}: ToolbarToggleProps) {
  const triggerProps = useMemo(
    () => ({
      render: (
        <Toolbar.Button
          disabled={disabled}
          render={
            <ToggleButton
              aria-label={label}
              icon={icon}
              activeIcon={activeIcon}
              pressed={pressed}
              onPressedChange={onPressedChange}
            />
          }
        />
      ),
    }),
    [activeIcon, disabled, icon, label, onPressedChange, pressed],
  )
  return (
    <Tooltip triggerProps={triggerProps} trigger={null}>
      <TooltipBody title={title ?? label} hint={hint} />
    </Tooltip>
  )
})
