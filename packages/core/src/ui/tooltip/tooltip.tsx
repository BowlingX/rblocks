import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip'
import type * as React from 'react'
import { memo, type PropsWithChildren, type ReactNode } from 'react'
import { ArrowSvg } from '#ui/shared/icons'
import { usePortalContainer } from '#ui/theme'
import styles from './styles.module.css'

export type TooltipProps = PropsWithChildren<{
  trigger: ReactNode
  triggerProps?: React.ComponentProps<typeof BaseTooltip.Trigger>
  portalProps?: React.ComponentProps<typeof BaseTooltip.Portal>
}> &
  BaseTooltip.Root.Props

const Tooltip = memo(function InnerTooltip({
  children,
  trigger,
  triggerProps,
  portalProps,
  ...rest
}: TooltipProps) {
  const portalContainer = usePortalContainer()
  return (
    <BaseTooltip.Root {...rest}>
      <BaseTooltip.Trigger className={styles['trigger']} {...triggerProps}>
        {trigger}
      </BaseTooltip.Trigger>
      <BaseTooltip.Portal container={portalContainer} {...portalProps}>
        <BaseTooltip.Positioner
          className={styles['positioner']}
          sideOffset={10}
        >
          <BaseTooltip.Popup className={styles['popup']}>
            <BaseTooltip.Arrow className={styles['arrow']}>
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
