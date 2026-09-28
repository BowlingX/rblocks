import type * as React from 'react'
import { type PropsWithChildren, type ReactNode, memo } from 'react'

import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip'
import { cx } from 'cva'

import { TooltipPopup, type TooltipPopupProps } from './tooltip-parts.js'
import { tooltipTriggerClassName } from './trigger-class.js'

export type TooltipProps = PropsWithChildren<{
  /** Element to render as the tooltip trigger */
  trigger: ReactNode
  /** Pass-through props for `BaseTooltip.Trigger` (`render`, `className`, `ref`, …) */
  triggerProps?: React.ComponentProps<typeof BaseTooltip.Trigger>
}> &
  Omit<TooltipPopupProps, 'children'> &
  BaseTooltip.Root.Props

const Tooltip = memo(function InnerTooltip({
  children,
  trigger,
  triggerProps,
  portalProps,
  positionerProps,
  popupProps,
  ...rest
}: TooltipProps) {
  return (
    <BaseTooltip.Root {...rest}>
      <BaseTooltip.Trigger
        {...triggerProps}
        className={cx(tooltipTriggerClassName, triggerProps?.className)}
      >
        {trigger}
      </BaseTooltip.Trigger>
      <TooltipPopup
        portalProps={portalProps}
        positionerProps={positionerProps}
        popupProps={popupProps}
      >
        {children}
      </TooltipPopup>
    </BaseTooltip.Root>
  )
})

export { Tooltip }
