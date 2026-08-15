import { type ReactNode, memo, useCallback, useEffect, useState } from 'react'

import type { RJSFSchema } from '@rjsf/utils'

import { Collapsible } from '#ui/collapsible'
import { useFormNavigationOptional } from '#ui/form/json-form/theme/form-navigation-context.jsx'

interface CollapsibleObjectProps {
  /** The property name */
  name: string
  /** The schema for this property */
  propSchema: RJSFSchema
  /** The field ID prefix for this collapsible's contents */
  fieldId: string
  uiTitle?: string
  /** Starts closed when false, e.g. an object field declaring `widget: 'collapsed'`. */
  defaultOpen?: boolean
  suffix?: ReactNode
  children: ReactNode
}

/**
 * Memoized component for rendering an object property inside a collapsible.
 * Registers with FormNavigationContext to support navigating to fields.
 */
function CollapsibleObjectComponent({
  name,
  propSchema,
  fieldId,
  uiTitle,
  defaultOpen = true,
  suffix,
  children,
}: CollapsibleObjectProps) {
  const navigation = useFormNavigationOptional()
  const [isOpen, setIsOpen] = useState(defaultOpen)

  const propTitle =
    uiTitle ??
    (typeof propSchema === 'object' && propSchema.title
      ? propSchema.title
      : name)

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
      title={propTitle}
      suffix={suffix}
      open={isOpen}
      onOpenChange={setIsOpen}
    >
      {children}
    </Collapsible>
  )
}

export const CollapsibleObject = memo(CollapsibleObjectComponent)
