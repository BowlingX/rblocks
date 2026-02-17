'use client'

import type { ReactNode } from 'react'
import { useEffect } from 'react'
import { Popover, type PopoverProps } from '@/lib/components/ui/popover/popover'
import {
  FormPopover,
  useHasFormPopover,
  useInsideFormPopover,
} from './form-popover'

export interface ConditionalFormPopoverProps
  extends Pick<
    PopoverProps,
    'children' | 'open' | 'arrow' | 'popupClassName' | 'aria-label'
  > {
  fieldId: string
  nativeButton?: boolean
  onOpenChange?: (open: boolean) => void
  renderTrigger?: PopoverProps['renderTrigger']
}

export function ConditionalFormPopover({
  fieldId,
  nativeButton,
  children,
  onOpenChange,
  renderTrigger,
  ...rest
}: ConditionalFormPopoverProps) {
  const hasFormPopover = useHasFormPopover()
  const insideFormPopover = useInsideFormPopover()

  if (!renderTrigger) return null

  if (hasFormPopover && !insideFormPopover) {
    return (
      <FormPopover.Trigger
        fieldId={fieldId}
        nativeButton={nativeButton}
        payload={{
          content: (
            <OpenStateSync onOpenChange={onOpenChange}>
              {children}
            </OpenStateSync>
          ),
        }}
        render={renderTrigger}
      />
    )
  }

  return (
    <Popover
      onOpenChange={onOpenChange}
      renderTrigger={renderTrigger}
      {...rest}
    >
      {children}
    </Popover>
  )
}

function OpenStateSync({
  onOpenChange,
  children,
}: {
  onOpenChange?: (open: boolean) => void
  children: ReactNode
}) {
  useEffect(() => {
    onOpenChange?.(true)
    return () => onOpenChange?.(false)
  }, [onOpenChange])

  return children
}
