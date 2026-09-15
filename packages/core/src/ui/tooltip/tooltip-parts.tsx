import type * as React from 'react'
import type { ReactNode } from 'react'

import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip'
import { cx } from 'cva'

import { popupSurface } from '#ui/form/popup-surface.js'
import { ArrowSvg } from '#ui/shared/icons'
import { popupArrow } from '#ui/shared/popup-arrow.js'
import { usePortalContainer } from '#ui/theme'

import styles from './styles.module.css'

export interface TooltipPopupProps {
  children: ReactNode
  /** Pass-through props for `BaseTooltip.Portal` */
  portalProps?: React.ComponentProps<typeof BaseTooltip.Portal>
  /** Pass-through props for `BaseTooltip.Popup` */
  popupProps?: React.ComponentProps<typeof BaseTooltip.Popup>
}

/** The portaled bubble of a `BaseTooltip.Root`, for triggers composed outside {@link Tooltip}. */
export function TooltipPopup({
  children,
  portalProps,
  popupProps,
}: TooltipPopupProps) {
  const portalContainer = usePortalContainer()
  return (
    <BaseTooltip.Portal container={portalContainer} {...portalProps}>
      <BaseTooltip.Positioner sideOffset={10} className={styles['positioner']}>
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
