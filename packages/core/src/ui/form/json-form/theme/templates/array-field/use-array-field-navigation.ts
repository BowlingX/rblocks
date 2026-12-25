import { useRef, useState } from 'react'

import { useFormContainer } from '#ui/form/json-form/theme/form-navigation-context.jsx'
import { parseIndexSegment } from '#utils/index-segment.js'

import type { ArrayVirtualizer } from './virtualized-items.js'

/**
 * Registers the array with form navigation. At depth 0/1 the array owns its
 * collapsible; deeper, the surrounding ObjectPreview popover handles
 * expansion and the array only scrolls its virtualizer to a field.
 */
export function useArrayFieldNavigation(fieldId: string, depth: number) {
  const [isOpen, setIsOpen] = useState(true)
  const virtualizerRef = useRef<ArrayVirtualizer | null>(null)

  const scrollToField = (targetFieldId: string) => {
    if (!targetFieldId.startsWith(`${fieldId}_`)) return
    const v = virtualizerRef.current
    const scrollEl = v?.scrollElement
    if (!v || !scrollEl || scrollEl.clientHeight === 0) return
    const index = parseIndexSegment(
      targetFieldId.slice(fieldId.length + 1).split('_')[0] ?? '',
    )
    if (index === undefined) return
    v.scrollToIndex(index, { align: 'auto', behavior: 'auto' })
  }

  useFormContainer(fieldId, {
    expand: () => setIsOpen(true),
    isExpanded: () => depth >= 2 || isOpen,
    scrollToField,
  })

  return { isOpen, setIsOpen, virtualizerRef }
}
