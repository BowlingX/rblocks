import { useCallback, useState } from 'react'

import { slugify } from './slugify.js'

function resolveInitial<T>(initial: T | (() => T)) {
  return typeof initial === 'function' ? (initial as () => T)() : initial
}

const alwaysAutoSlug = () => true

function derivedSlug<T extends { name: string }>(
  data: T,
  autoSlug: (formData: T) => boolean,
) {
  return autoSlug(data) ? slugify(data.name) : ''
}

export function useNodeFormData<T extends { name: string; slug?: string }>(
  initial: T | (() => T),
  autoSlug: (formData: T) => boolean = alwaysAutoSlug,
) {
  const [state, setState] = useState(() => ({
    formData: resolveInitial(initial),
    slugOverridden: false,
  }))

  const applyChange = useCallback(
    (patch: Partial<T>) => {
      setState(({ formData: prev, slugOverridden }) => {
        const next = { ...prev, ...patch }
        const nextSlug = next.slug ?? ''
        const overridden =
          slugOverridden ||
          (nextSlug !== (prev.slug ?? '') &&
            nextSlug !== derivedSlug(prev, autoSlug))
        return {
          formData: overridden
            ? next
            : { ...next, slug: derivedSlug(next, autoSlug) },
          slugOverridden: overridden,
        }
      })
    },
    [autoSlug],
  )

  return { formData: state.formData, applyChange }
}
