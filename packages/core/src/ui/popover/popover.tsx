import type * as React from 'react'
import { type PropsWithChildren, type ReactNode, memo, useState } from 'react'

import { Popover as BasePopover } from '@base-ui/react/popover'
import { cx } from 'cva'

import { popupSurface } from '#ui/form/popup-surface.js'
import { usePortalContainer } from '#ui/theme'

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
  trigger?: never
}

export type PopoverProps = WithTrigger | WithRenderTrigger

const Popover = memo(function InnerPopover(props: PopoverProps) {
  const {
    children,
    title,
    description,
    triggerProps,
    positionerProps,
    portalProps,
    popupProps,
    ...rest
  } = props
  const portalContainer = usePortalContainer()
  const [popupElement, setPopupElement] = useState<HTMLElement | null>(null)

  return (
    <BasePopover.Root {...rest}>
      {'renderTrigger' in props && props.renderTrigger ? (
        <BasePopover.Trigger render={props.renderTrigger} {...triggerProps}>
          {props.triggerContent}
        </BasePopover.Trigger>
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
