'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useFormNavigationOptional } from '@/lib/components/ui/form/json-form/theme/form-navigation-context'
import {
  FormPopover,
  useHasFormPopover,
  useInsideFormPopover,
} from './form-popover'
import { Popover, type PopoverProps } from './popover'

export interface ConditionalFormPopoverProps
  extends Pick<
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
  fieldId,
  nativeButton,
  children,
  title,
  description,
  renderTrigger,
  ...rest
}: ConditionalFormPopoverProps) {
  const hasFormPopover = useHasFormPopover()
  const insideFormPopover = useInsideFormPopover()

  const payload = useMemo(
    () => ({ content: children, title, description }),
    [children, title, description],
  )

  if (!renderTrigger) return null

  if (hasFormPopover && !insideFormPopover) {
    return (
      <FormPopover.Trigger
        fieldId={fieldId}
        nativeButton={nativeButton}
        payload={payload}
        render={renderTrigger}
      />
    )
  }

  return (
    <NavigablePopover
      fieldId={fieldId}
      nativeButton={nativeButton}
      renderTrigger={renderTrigger}
      title={title}
      description={description}
      {...rest}
    >
      {children}
    </NavigablePopover>
  )
}

function NavigablePopover({
  fieldId,
  children,
  nativeButton,
  ...rest
}: ConditionalFormPopoverProps &
  Required<Pick<ConditionalFormPopoverProps, 'renderTrigger'>>) {
  const navigation = useFormNavigationOptional()

  const [open, setOpen] = useState(false)

  const expand = useCallback(() => setOpen(true), [])
  const isExpanded = useCallback(() => open, [open])

  useEffect(() => {
    if (!navigation) return
    return navigation.registerContainer(fieldId, { expand, isExpanded })
  }, [navigation, fieldId, expand, isExpanded])

  const triggerProps = useMemo(() => ({ nativeButton }), [nativeButton])

  return (
    <Popover
      {...rest}
      open={open}
      onOpenChange={setOpen}
      triggerProps={triggerProps}
    >
      {children}
    </Popover>
  )
}
