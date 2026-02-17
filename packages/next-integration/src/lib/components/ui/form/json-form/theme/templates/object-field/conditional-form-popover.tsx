'use client'

import { useMemo } from 'react'
import { Popover, type PopoverProps } from '@/lib/components/ui/popover/popover'
import {
  FormPopover,
  useHasFormPopover,
  useInsideFormPopover,
} from './form-popover'

export interface ConditionalFormPopoverProps
  extends Pick<
    PopoverProps,
    | 'children'
    | 'open'
    | 'arrow'
    | 'popupClassName'
    | 'aria-label'
    | 'onOpenChange'
  > {
  fieldId: string
  nativeButton?: boolean
  renderTrigger?: PopoverProps['renderTrigger']
}

export function ConditionalFormPopover({
  fieldId,
  nativeButton,
  children,
  renderTrigger,
  ...rest
}: ConditionalFormPopoverProps) {
  const hasFormPopover = useHasFormPopover()
  const insideFormPopover = useInsideFormPopover()

  const payload = useMemo(() => ({ content: children }), [children])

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
    <Popover renderTrigger={renderTrigger} {...rest}>
      {children}
    </Popover>
  )
}
