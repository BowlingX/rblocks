'use client'

import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type RefObject,
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { useFormNavigationOptional } from '#ui/form/json-form/theme/form-navigation-context.jsx'

import { useFormAnchorPositioner } from './form-popover.js'
import { Popover, type PopoverProps } from './popover.js'

export interface ConditionalFormPopoverProps extends Pick<
  PopoverProps,
  'children' | 'popupProps' | 'title' | 'description' | 'renderTrigger'
> {
  fieldId: string
  nativeButton?: boolean
}

export function ConditionalFormPopover({
  renderTrigger,
  ...rest
}: ConditionalFormPopoverProps) {
  if (!renderTrigger) return null

  return <NavigablePopover {...rest} renderTrigger={renderTrigger} />
}

type LazyTriggerElement = ReactElement<{
  id?: string
  ref?: React.Ref<HTMLElement>
  onClick?: (event: MouseEvent<HTMLElement>) => void
  onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void
  'aria-haspopup'?: 'dialog' | 'true' | 'false'
  'aria-expanded'?: boolean
}>

function isActivationKey(event: KeyboardEvent<HTMLElement>) {
  return event.key === 'Enter' || event.key === ' '
}

function cloneLazyTrigger(
  triggerElement: LazyTriggerElement,
  id: string,
  triggerRef: RefObject<HTMLButtonElement | null>,
  requestLazyOpen: () => void,
) {
  const originalOnClick = triggerElement.props.onClick
  const originalOnKeyDown = triggerElement.props.onKeyDown
  return cloneElement(triggerElement, {
    id,
    ref: triggerRef as unknown as React.Ref<HTMLElement>,
    'aria-haspopup': 'dialog',
    'aria-expanded': false,
    onClick: (event: MouseEvent<HTMLElement>) => {
      originalOnClick?.(event)
      if (!event.defaultPrevented) requestLazyOpen()
    },
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      originalOnKeyDown?.(event)
      if (!event.defaultPrevented && isActivationKey(event)) {
        event.preventDefault()
        requestLazyOpen()
      }
    },
  })
}

function useNavigableOpen(fieldId: string) {
  const navigation = useFormNavigationOptional()
  const [open, setOpen] = useState(false)
  const [hasOpened, setHasOpened] = useState(false)
  const pendingInitialOpenRef = useRef(false)
  // Set when the navigation walker opens the popover so Base UI's default
  // `initialFocus` is suppressed; the walker focuses the navigation target
  // itself, and we don't want the popup container or its first tabbable
  // child stealing focus first.
  const navigationExpandRef = useRef(false)

  const handleOpenChange = useCallback((nextOpen: boolean) => {
    setOpen(nextOpen)
    if (nextOpen) setHasOpened(true)
    if (!nextOpen) navigationExpandRef.current = false
  }, [])

  const requestLazyOpen = useCallback(() => {
    pendingInitialOpenRef.current = true
    setHasOpened(true)
  }, [])

  useLayoutEffect(() => {
    if (!hasOpened || !pendingInitialOpenRef.current) return
    pendingInitialOpenRef.current = false
    setOpen(true)
  }, [hasOpened])

  const expand = useCallback(() => {
    navigationExpandRef.current = true
    if (hasOpened) setOpen(true)
    else requestLazyOpen()
  }, [hasOpened, requestLazyOpen])
  const isExpanded = useCallback(() => open, [open])

  const initialFocus = useCallback(() => {
    if (navigationExpandRef.current) {
      navigationExpandRef.current = false
      return false
    }
    return true
  }, [])

  useEffect(() => {
    if (!navigation) return
    return navigation.registerContainer(fieldId, { expand, isExpanded })
  }, [navigation, fieldId, expand, isExpanded])

  return { open, hasOpened, handleOpenChange, requestLazyOpen, initialFocus }
}

function NavigablePopover({
  fieldId,
  children,
  nativeButton,
  popupProps,
  ...rest
}: ConditionalFormPopoverProps &
  Required<Pick<ConditionalFormPopoverProps, 'renderTrigger'>>) {
  const { open, hasOpened, handleOpenChange, requestLazyOpen, initialFocus } =
    useNavigableOpen(fieldId)
  const triggerRef = useRef<HTMLButtonElement | null>(null)

  const triggerProps = useMemo(
    () => ({ nativeButton, id: fieldId, ref: triggerRef }),
    [nativeButton, fieldId],
  )

  const positionerProps = useFormAnchorPositioner(triggerRef)

  const mergedPopupProps = useMemo(
    () => ({ initialFocus, ...popupProps }),
    [initialFocus, popupProps],
  )

  if (!hasOpened && isValidElement(rest.renderTrigger)) {
    return cloneLazyTrigger(
      rest.renderTrigger as LazyTriggerElement,
      fieldId,
      // oxlint-disable-next-line react/refs -- cloneElement only forwards the ref and ref-touching handlers as props
      triggerRef,
      requestLazyOpen,
    )
  }

  return (
    <Popover
      {...rest}
      open={open}
      onOpenChange={handleOpenChange}
      triggerProps={triggerProps}
      positionerProps={positionerProps}
      popupProps={mergedPopupProps}
    >
      {children}
    </Popover>
  )
}
