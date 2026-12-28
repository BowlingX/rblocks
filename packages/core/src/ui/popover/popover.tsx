import type * as React from 'react'
import {
  type PropsWithChildren,
  type ReactNode,
  type RefObject,
  memo,
  useCallback,
  useDeferredValue,
  useRef,
  useState,
} from 'react'

import { Popover as BasePopover } from '@base-ui/react/popover'
import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip'
import { cx } from 'cva'

import type { GoBack } from '#ui/popover-stack'

import { popupSurface } from '#ui/form/popup-surface.js'
import { usePortalContainer } from '#ui/theme'
import { TooltipPopup } from '#ui/tooltip'

import {
  PopoverArrow,
  PopoverDescription,
  PopoverTitle,
} from './popover-parts.js'
import { PopupScope } from './popup-scope.js'
import styles from './styles.module.css'

type BaseProps = PropsWithChildren<{
  title?: ReactNode
  /** Controls at the end of the title's row, such as an icon button */
  titleAction?: ReactNode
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
  popupProps?: Omit<React.ComponentProps<typeof BasePopover.Popup>, 'ref'>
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

function useEnteringOpen(open: boolean | undefined) {
  const mounted = useDeferredValue(true, open ? false : undefined)
  return open && mounted
}

type OpenChange = NonNullable<BasePopover.Root.Props['onOpenChange']>

/** While a page of a stack shows that leads back, Escape goes back instead of closing the popover. */
function useEscapeGoesBack(
  goBackRef: RefObject<GoBack | null>,
  onOpenChange: OpenChange | undefined,
) {
  return useCallback<OpenChange>(
    (open, details) => {
      if (details.reason === 'escape-key' && goBackRef.current?.()) {
        details.cancel()
        return
      }
      onOpenChange?.(open, details)
    },
    [goBackRef, onOpenChange],
  )
}

const Popover = memo(function InnerPopover(props: PopoverProps) {
  const {
    children,
    title,
    titleAction,
    description,
    triggerProps,
    positionerProps,
    portalProps,
    popupProps,
    open,
    onOpenChange,
    ...rest
  } = props
  const portalContainer = usePortalContainer()
  const [popupElement, setPopupElement] = useState<HTMLElement | null>(null)
  const entering = useEnteringOpen(open)
  const goBackRef = useRef<GoBack | null>(null)
  const handleOpenChange = useEscapeGoesBack(goBackRef, onOpenChange)

  return (
    <BasePopover.Root {...rest} open={entering} onOpenChange={handleOpenChange}>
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
            {...popupProps}
            ref={setPopupElement}
            className={popupSurface({
              class: cx(styles['popup'], popupProps?.className),
            })}
          >
            <PopoverArrow />
            <PopoverTitle action={titleAction}>{title}</PopoverTitle>
            <PopoverDescription>{description}</PopoverDescription>
            <PopupScope element={popupElement} goBackRef={goBackRef}>
              <div className={styles['content']}>{children}</div>
            </PopupScope>
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  )
})

export { Popover }
