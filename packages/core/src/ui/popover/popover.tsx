import type * as React from 'react'
import {
  type PropsWithChildren,
  type ReactNode,
  memo,
  useDeferredValue,
  useState,
} from 'react'

import { Popover as BasePopover } from '@base-ui/react/popover'
import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip'
import { cx } from 'cva'

import { popupSurface } from '#ui/form/popup-surface.js'
import { usePortalContainer } from '#ui/theme'
import { TooltipPopup } from '#ui/tooltip'

import { PopupElementProvider } from './form-popover.js'
import {
  PopoverArrow,
  PopoverDescription,
  PopoverTitle,
} from './popover-parts.js'
import styles from './styles.module.css'

type BaseProps = PropsWithChildren<{
  title?: ReactNode
  description?: ReactNode
  /** Pass-through props for `BasePopover.Trigger` */
  triggerProps?: Omit<
    React.ComponentProps<typeof BasePopover.Trigger>,
    'render'
  >
  /** Pass-through props for `BasePopover.Positioner` */
  positionerProps?: React.ComponentProps<typeof BasePopover.Positioner>
  /** Pass-through props for `BasePopover.Portal` */
  portalProps?: React.ComponentProps<typeof BasePopover.Portal>
  /** Pass-through props for `BasePopover.Popup` (`initialFocus`, `finalFocus`, `aria-label`, …) */
  popupProps?: React.ComponentProps<typeof BasePopover.Popup>
}> &
  BasePopover.Root.Props

type WithTrigger = BaseProps & {
  /** Content to render inside the default button trigger */
  trigger: ReactNode
  renderTrigger?: never
}

type WithRenderTrigger = BaseProps & {
  /** Custom element to render as trigger (e.g., input) */
  renderTrigger: React.ComponentProps<typeof BasePopover.Trigger>['render']
  /** Content to render inside the custom trigger element */
  triggerContent?: ReactNode
  /** Tooltip shown on the custom trigger, e.g. the name of an icon-only button */
  tooltip?: ReactNode
  trigger?: never
}

type TooltipRender = React.ComponentProps<typeof BaseTooltip.Trigger>['render']

function CustomTrigger({
  renderTrigger,
  triggerContent,
  triggerProps,
  tooltip,
  portalProps,
}: Pick<WithRenderTrigger, 'renderTrigger' | 'triggerContent' | 'tooltip'> &
  Pick<BaseProps, 'triggerProps' | 'portalProps'>) {
  if (!tooltip) {
    return (
      <BasePopover.Trigger render={renderTrigger} {...triggerProps}>
        {triggerContent}
      </BasePopover.Trigger>
    )
  }
  return (
    <BaseTooltip.Root>
      <BasePopover.Trigger
        render={<BaseTooltip.Trigger render={renderTrigger as TooltipRender} />}
        {...triggerProps}
      >
        {triggerContent}
      </BasePopover.Trigger>
      <TooltipPopup portalProps={portalProps}>{tooltip}</TooltipPopup>
    </BaseTooltip.Root>
  )
}

export type PopoverProps = WithTrigger | WithRenderTrigger

/** `open` held back for the first render when a popover mounts open, e.g. once the panel holding it shows, so it still plays its enter transition. */
function useEnteringOpen(open: boolean | undefined) {
  const mounted = useDeferredValue(true, open ? false : undefined)
  return open && mounted
}

const Popover = memo(function InnerPopover(props: PopoverProps) {
  const {
    children,
    title,
    description,
    triggerProps,
    positionerProps,
    portalProps,
    popupProps,
    open,
    ...rest
  } = props
  const portalContainer = usePortalContainer()
  const [popupElement, setPopupElement] = useState<HTMLElement | null>(null)
  const entering = useEnteringOpen(open)

  return (
    <BasePopover.Root {...rest} open={entering}>
      {'renderTrigger' in props && props.renderTrigger ? (
        <CustomTrigger
          renderTrigger={props.renderTrigger}
          triggerContent={props.triggerContent}
          triggerProps={triggerProps}
          tooltip={props.tooltip}
          portalProps={portalProps}
        />
      ) : (
        <BasePopover.Trigger
          {...triggerProps}
          className={cx(styles['trigger'], triggerProps?.className)}
        >
          {'trigger' in props && props.trigger}
        </BasePopover.Trigger>
      )}
      <BasePopover.Portal container={portalContainer} {...portalProps}>
        <BasePopover.Positioner
          sideOffset={10}
          {...positionerProps}
          className={cx(styles['positioner'], positionerProps?.className)}
        >
          <BasePopover.Popup
            ref={setPopupElement}
            {...popupProps}
            className={popupSurface({
              class: cx(styles['popup'], popupProps?.className),
            })}
          >
            <PopoverArrow />
            <PopoverTitle>{title}</PopoverTitle>
            <PopoverDescription>{description}</PopoverDescription>
            <PopupElementProvider element={popupElement}>
              <div className={styles['content']}>{children}</div>
            </PopupElementProvider>
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  )
})

export { Popover }
