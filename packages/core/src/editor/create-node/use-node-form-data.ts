import { useCallback, useState } from 'react'

import { slugify } from './slugify.js'

function resolveInitial<T>(initial: T | (() => T)) {
  return typeof initial === 'function' ? (initial as () => T)() : initial
}

export function useNodeFormData<T extends { name: string; slug: string }>(
  initial: T | (() => T),
) {
  const [state, setState] = useState(() => ({
    formData: resolveInitial(initial),
    slugOverridden: false,
  }))

  const applyChange = useCallback((patch: Partial<T>) => {
    setState(({ formData: prev, slugOverridden }) => {
      const next = { ...prev, ...patch }
      const overridden =
        slugOverridden ||
        (next.slug !== prev.slug && next.slug !== slugify(prev.name))
      return {
        formData: overridden ? next : { ...next, slug: slugify(next.name) },
        slugOverridden: overridden,
      }
    })
  }, [])

  return { formData: state.formData, applyChange }
}
