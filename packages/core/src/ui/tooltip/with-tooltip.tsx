'use client'

import { type ReactElement, type ReactNode, useMemo } from 'react'

import type { HotkeyChord } from '@tanstack/react-hotkeys'

import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip'

import { Shortcut } from '#ui/kbd'

import { useSharedTooltip } from './shared-tooltip.js'
import styles from './styles.module.css'
import { TooltipPopup, type TooltipPopupProps } from './tooltip-parts.js'

interface WithTooltipProps extends Pick<
  TooltipPopupProps,
  'portalProps' | 'positionerProps'
> {
  /** Tooltip text, usually the element's accessible name */
  label: ReactNode
  /** Keys shown next to the label */
  shortcut?: HotkeyChord
  /** The interactive element the tooltip describes; it keeps its own children */
  render: ReactElement
}

/** Tooltip content of a label followed by its keyboard shortcut. */
export function TooltipShortcutHint({
  label,
  shortcut,
}: {
  label: ReactNode
  shortcut: HotkeyChord
}) {
  return (
    <span className={styles['hint']}>
      {label}
      <Shortcut keys={shortcut} />
    </span>
  )
}

/**
 * Adds a tooltip to one interactive element
 */
export function WithTooltip({
  label,
  shortcut,
  render,
  portalProps,
  positionerProps,
}: WithTooltipProps) {
  const shared = useSharedTooltip()
  const popup = useMemo<TooltipPopupProps>(
    () => ({
      children: shortcut ? (
        <TooltipShortcutHint label={label} shortcut={shortcut} />
      ) : (
        label
      ),
      portalProps,
      positionerProps,
    }),
    [label, shortcut, portalProps, positionerProps],
  )
  if (shared) {
    return (
      <BaseTooltip.Trigger handle={shared} payload={popup} render={render} />
    )
  }
  return (
    <BaseTooltip.Root>
      <BaseTooltip.Trigger render={render} />
      <TooltipPopup {...popup} />
    </BaseTooltip.Root>
  )
}
