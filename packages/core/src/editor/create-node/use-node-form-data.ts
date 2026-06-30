import { useCallback, useRef, useState } from 'react'

import { slugify } from './slugify.js'

export function useNodeFormData<T extends { name: string; slug: string }>(
  initial: T | (() => T),
) {
  const [formData, setFormData] = useState<T>(initial)
  const slugOverriddenRef = useRef(false)

  const applyChange = useCallback((patch: Partial<T>) => {
    setFormData((prev) => {
      const next = { ...prev, ...patch }
      if (next.slug !== prev.slug && next.slug !== slugify(prev.name)) {
        slugOverriddenRef.current = true
      }
      if (!slugOverriddenRef.current) {
        next.slug = slugify(next.name)
      }
      return next
    })
  }, [])

  return { formData, applyChange }
}
