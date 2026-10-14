import { type ReactNode, useCallback, useEffect, useState } from 'react'

import { Collapsible } from '#ui/collapsible'
import { useFormNavigationOptional } from '#ui/form/json-form/theme/form-navigation-context.jsx'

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
  const navigation = useFormNavigationOptional()
  const [isOpen, setIsOpen] = useState(defaultOpen)

  const expand = useCallback(() => {
    setIsOpen(true)
  }, [])

  const isExpanded = useCallback(() => isOpen, [isOpen])

  // Register this collapsible with the navigation context
  useEffect(() => {
    if (!navigation) return

    return navigation.registerContainer(fieldId, {
      expand,
      isExpanded,
    })
  }, [navigation, fieldId, expand, isExpanded])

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
