'use client'

import { useCallback } from 'react'

import type { MessageDescriptor } from 'react-intl'

import { useFailureToast } from '#errors/use-failure-toast.js'
import { useToast } from '#ui/toast'

/** Runs a mutation and toasts either the given success title or the failure. */
export function useActionToast(failed: MessageDescriptor) {
  const toast = useToast()
  const fail = useFailureToast(failed)
  return useCallback(
    async (action: () => Promise<unknown>, title: string) => {
      try {
        await action()
        toast.add({ title, type: 'success' })
      } catch (error) {
        fail(error)
      }
    },
    [toast, fail],
  )
}
