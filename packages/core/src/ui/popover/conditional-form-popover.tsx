'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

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

  const expand = useCallback(() => setOpen(true), [])
  const isExpanded = useCallback(() => open, [open])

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

  return (
    <Popover
      {...rest}
      open={open}
      onOpenChange={setOpen}
      triggerProps={triggerProps}
      positionerProps={positionerProps}
    >
      {children}
    </Popover>
  )
}
