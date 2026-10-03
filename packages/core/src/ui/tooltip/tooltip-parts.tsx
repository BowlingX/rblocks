import type * as React from 'react'
import { type ReactNode, use } from 'react'

import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip'
import { cx } from 'cva'

import { popupSurface } from '#ui/form/popup-surface.js'
import { ArrowSvg } from '#ui/shared/icons'
import { popupArrow } from '#ui/shared/popup-arrow.js'
import { usePortalContainer } from '#ui/theme'

import { TooltipSideOffset } from './side-offset.js'
import styles from './styles.module.css'

export interface TooltipPopupProps {
  children: ReactNode
  /** Pass-through props for `BaseTooltip.Portal` */
  portalProps?: React.ComponentProps<typeof BaseTooltip.Portal>
  /** Pass-through props for `BaseTooltip.Positioner` */
  positionerProps?: React.ComponentProps<typeof BaseTooltip.Positioner>
  /** Pass-through props for `BaseTooltip.Popup` */
  popupProps?: React.ComponentProps<typeof BaseTooltip.Popup>
}

/** Shares the open delay of the tooltips inside, so neighbours open instantly once one shows. */
export const TooltipProvider = BaseTooltip.Provider

/** The portaled bubble of a `BaseTooltip.Root`, for triggers composed outside {@link Tooltip}. */
export function TooltipPopup({
  children,
  portalProps,
  positionerProps,
  popupProps,
}: TooltipPopupProps) {
  const portalContainer = usePortalContainer()
  const sideOffset = use(TooltipSideOffset)
  return (
    <BaseTooltip.Portal container={portalContainer} {...portalProps}>
      <BaseTooltip.Positioner
        sideOffset={sideOffset}
        {...positionerProps}
        className={cx(styles['positioner'], positionerProps?.className)}
      >
        <BaseTooltip.Popup
          {...popupProps}
          className={popupSurface({
            class: cx(styles['popup'], popupProps?.className),
          })}
        >
          <BaseTooltip.Arrow className={popupArrow()}>
            <ArrowSvg />
          </BaseTooltip.Arrow>
          {children}
        </BaseTooltip.Popup>
      </BaseTooltip.Positioner>
    </BaseTooltip.Portal>
  )
}
