'use client'

import { useCallback } from 'react'

import type { MessageDescriptor } from 'react-intl'

import { useFailureToast } from '#errors/use-failure-toast.js'
import { useToast } from '#ui/toast'

/** Runs a mutation and toasts either the success title, given or built from its result, or the failure. */
export function useActionToast(failed: MessageDescriptor) {
  const toast = useToast()
  const fail = useFailureToast(failed)
  return useCallback(
    async <T>(
      action: () => Promise<T>,
      title: string | ((result: T) => string),
    ) => {
      try {
        const result = await action()
        toast.add({
          title: typeof title === 'string' ? title : title(result),
          type: 'success',
        })
      } catch (error) {
        fail(error)
      }
    },
    [toast, fail],
  )
}
