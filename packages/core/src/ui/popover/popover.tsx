import type * as React from 'react'
import { type PropsWithChildren, type ReactNode, memo, useState } from 'react'

import { Popover as BasePopover } from '@base-ui/react/popover'
import { clsx } from 'clsx'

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
  /** Whether to show the arrow indicator. @default true */
  arrow?: boolean
  /** Additional class name for the popup element */
  popupClassName?: string
  triggerProps?: Omit<
    React.ComponentProps<typeof BasePopover.Trigger>,
    'render'
  >
  positionerProps?: Omit<
    React.ComponentProps<typeof BasePopover.Positioner>,
    'className'
  >
  portalProps?: React.ComponentProps<typeof BasePopover.Portal>
}> &
  BasePopover.Root.Props &
  Pick<
    React.ComponentProps<typeof BasePopover.Popup>,
    'aria-label' | 'initialFocus' | 'finalFocus'
  >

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
    arrow = true,
    popupClassName,
    triggerProps,
    positionerProps,
    portalProps,
    'aria-label': ariaLabel,
    initialFocus,
    finalFocus,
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
        <BasePopover.Trigger className={styles['trigger']} {...triggerProps}>
          {'trigger' in props && props.trigger}
        </BasePopover.Trigger>
      )}
      <BasePopover.Portal container={portalContainer} {...portalProps}>
        <BasePopover.Positioner
          sideOffset={10}
          {...positionerProps}
          className={styles['positioner']}
        >
          <BasePopover.Popup
            ref={setPopupElement}
            aria-label={ariaLabel}
            initialFocus={initialFocus}
            finalFocus={finalFocus}
            className={clsx(styles['popup'], popupClassName)}
          >
            {arrow && <PopoverArrow />}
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
