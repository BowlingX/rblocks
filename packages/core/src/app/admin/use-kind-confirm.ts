'use client'

import { useCallback, useMemo } from 'react'

import { usePendingConfirm } from '#ui/dialog'

interface Pending<K extends string, T> {
  kind: K
  item: T
}

/** One confirm dialog shared by several row actions, keyed by the action kind. */
export function useKindConfirm<K extends string, T>(
  run: (kind: K, item: T) => Promise<unknown>,
) {
  const confirm = usePendingConfirm<Pending<K, T>>()
  const request = useCallback(
    (kind: K) => (item: T) => confirm.request({ kind, item }),
    [confirm],
  )
  const onConfirm = useCallback(async () => {
    const pending = confirm.pending
    if (!pending) return
    await run(pending.kind, pending.item)
    confirm.clear()
  }, [confirm, run])
  const onOpenChange = useCallback(
    (open: boolean) => {
      if (!open) confirm.clear()
    },
    [confirm],
  )
  const { onOpenChangeComplete } = confirm
  return useMemo(
    () => ({
      pending: confirm.pending,
      open: confirm.open,
      request,
      onConfirm,
      onOpenChange,
      onOpenChangeComplete,
    }),
    [
      confirm.pending,
      confirm.open,
      request,
      onConfirm,
      onOpenChange,
      onOpenChangeComplete,
    ],
  )
}
