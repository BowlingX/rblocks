import { type ReactNode, useState } from 'react'

import { Collapsible } from '#ui/collapsible'
import { useFormContainer } from '#ui/form/json-form/theme/form-navigation-context.jsx'

interface CollapsibleObjectProps {
  title: string
  /** The field ID prefix for this collapsible's contents */
  fieldId: string
  /** Starts closed when false, e.g. an object field declaring `widget: 'collapsed'`. */
  defaultOpen?: boolean
  suffix?: ReactNode
  children: ReactNode
}

/**
 * Renders an object property inside a collapsible.
 * Registers with FormNavigationContext to support navigating to fields.
 */
export function CollapsibleObject({
  title,
  fieldId,
  defaultOpen = true,
  suffix,
  children,
}: CollapsibleObjectProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen)

  useFormContainer(fieldId, {
    expand: () => setIsOpen(true),
    isExpanded: () => isOpen,
  })

  return (
    <Collapsible
      title={title}
      suffix={suffix}
      open={isOpen}
      onOpenChange={setIsOpen}
    >
      {children}
    </Collapsible>
  )
}
