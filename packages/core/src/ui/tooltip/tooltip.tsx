import type * as React from 'react'
import { type PropsWithChildren, type ReactNode, memo } from 'react'

import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip'
import { cx } from 'cva'

import { popupSurface } from '#ui/form/popup-surface.js'
import { ArrowSvg } from '#ui/shared/icons'
import { popupArrow } from '#ui/shared/popup-arrow.js'
import { usePortalContainer } from '#ui/theme'

import styles from './styles.module.css'

export type TooltipProps = PropsWithChildren<{
  /** Element to render as the tooltip trigger */
  trigger: ReactNode
  /** Pass-through props for `BaseTooltip.Trigger` (`render`, `className`, `ref`, …) */
  triggerProps?: React.ComponentProps<typeof BaseTooltip.Trigger>
  /** Pass-through props for `BaseTooltip.Portal` */
  portalProps?: React.ComponentProps<typeof BaseTooltip.Portal>
  /** Pass-through props for `BaseTooltip.Popup` (use `id` here instead of the old `popupId`) */
  popupProps?: React.ComponentProps<typeof BaseTooltip.Popup>
}> &
  BaseTooltip.Root.Props

const Tooltip = memo(function InnerTooltip({
  children,
  trigger,
  triggerProps,
  portalProps,
  popupProps,
  ...rest
}: TooltipProps) {
  const portalContainer = usePortalContainer()
  return (
    <BaseTooltip.Root {...rest}>
      <BaseTooltip.Trigger
        {...triggerProps}
        className={cx(styles['trigger'], triggerProps?.className)}
      >
        {trigger}
      </BaseTooltip.Trigger>
      <BaseTooltip.Portal container={portalContainer} {...portalProps}>
        <BaseTooltip.Positioner
          sideOffset={10}
          className={styles['positioner']}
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
    </BaseTooltip.Root>
  )
})

export { Tooltip }
