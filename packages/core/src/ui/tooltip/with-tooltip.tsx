'use client'

import { type ReactElement, type ReactNode, useMemo } from 'react'

import type { Hotkey } from '@tanstack/react-hotkeys'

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
  shortcut?: Hotkey
  /** The interactive element the tooltip describes; it keeps its own children */
  render: ReactElement
}

/**
 * Adds a tooltip to one interactive element
 */
export function WithTooltip({
  label,
  shortcut,
  render,
  ...popupProps
}: WithTooltipProps) {
  const shared = useSharedTooltip()
  const content = useMemo(
    () =>
      shortcut ? (
        <span className={styles['hint']}>
          {label}
          <Shortcut keys={shortcut} />
        </span>
      ) : (
        label
      ),
    [label, shortcut],
  )
  if (shared) {
    return (
      <BaseTooltip.Trigger handle={shared} payload={content} render={render} />
    )
  }
  return (
    <BaseTooltip.Root>
      <BaseTooltip.Trigger render={render} />
      <TooltipPopup {...popupProps}>{content}</TooltipPopup>
    </BaseTooltip.Root>
  )
}
