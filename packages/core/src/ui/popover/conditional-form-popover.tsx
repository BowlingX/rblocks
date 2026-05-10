'use client'

import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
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

import { useFormAnchor, useInsideFormPopover } from './form-popover.js'
import { Popover, type PopoverProps } from './popover.js'

export interface ConditionalFormPopoverProps extends Pick<
  PopoverProps,
  | 'children'
  | 'arrow'
  | 'popupClassName'
  | 'aria-label'
  | 'title'
  | 'description'
  | 'renderTrigger'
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

function NavigablePopover({
  fieldId,
  children,
  nativeButton,
  ...rest
}: ConditionalFormPopoverProps &
  Required<Pick<ConditionalFormPopoverProps, 'renderTrigger'>>) {
  const navigation = useFormNavigationOptional()
  const insidePopup = useInsideFormPopover()
  // Only apply the form-bounds anchor at the top level. A popover triggered
  // from inside an already-open popover is nested and should anchor to its
  // own trigger (default Popover positioning).
  const formAnchor = useFormAnchor()
  const effectiveFormAnchor = insidePopup ? null : formAnchor

  const [open, setOpen] = useState(false)
  const [hasOpened, setHasOpened] = useState(false)
  const pendingInitialOpenRef = useRef(false)
  // Set when the navigation walker opens the popover so Base UI's default
  // `initialFocus` is suppressed — the walker focuses the navigation target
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

  const triggerRef = useRef<HTMLButtonElement | null>(null)

  const triggerProps = useMemo(
    () => ({ nativeButton, id: fieldId, ref: triggerRef }),
    [nativeButton, fieldId],
  )

  // When inside a form (root object), anchor the popup to the form's
  // bounds at the trigger's vertical position so it flies out the side of
  // the form instead of next to the trigger button.
  const positionerProps = useMemo(() => {
    if (!effectiveFormAnchor) return
    const { formRef, position } = effectiveFormAnchor
    return {
      side: position,
      sideOffset: 16,
      anchor: {
        getBoundingClientRect() {
          const formRect = formRef.current?.getBoundingClientRect()
          const triggerRect = triggerRef.current?.getBoundingClientRect()
          if (!formRect || !triggerRect) return new DOMRect()
          return new DOMRect(
            formRect.x,
            triggerRect.y,
            formRect.width,
            triggerRect.height,
          )
        },
      },
      collisionAvoidance: { side: 'flip', align: 'shift' } as const,
    }
  }, [effectiveFormAnchor])

  if (!hasOpened && isValidElement(rest.renderTrigger)) {
    const triggerElement = rest.renderTrigger as ReactElement<{
      id?: string
      ref?: React.Ref<HTMLElement>
      onClick?: (event: MouseEvent<HTMLElement>) => void
      onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void
      'aria-haspopup'?: 'dialog' | 'true' | 'false'
      'aria-expanded'?: boolean
    }>
    const originalOnClick = triggerElement.props.onClick
    const originalOnKeyDown = triggerElement.props.onKeyDown
    return cloneElement(triggerElement, {
      id: fieldId,
      ref: triggerRef as unknown as React.Ref<HTMLElement>,
      'aria-haspopup': 'dialog',
      'aria-expanded': false,
      onClick: (event: MouseEvent<HTMLElement>) => {
        originalOnClick?.(event)
        if (!event.defaultPrevented) requestLazyOpen()
      },
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        originalOnKeyDown?.(event)
        if (
          !event.defaultPrevented &&
          (event.key === 'Enter' || event.key === ' ')
        ) {
          event.preventDefault()
          requestLazyOpen()
        }
      },
    })
  }

  return (
    <Popover
      {...rest}
      open={open}
      onOpenChange={handleOpenChange}
      triggerProps={triggerProps}
      positionerProps={positionerProps}
      initialFocus={initialFocus}
    >
      {children}
    </Popover>
  )
}
