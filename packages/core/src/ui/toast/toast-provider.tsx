'use client'

import { type ComponentProps, createContext, use, useState } from 'react'

import { Toast as BaseToast } from '@base-ui/react/toast'

type ToastManager = ReturnType<typeof BaseToast.createToastManager>

const ToastManagerContext = createContext<ToastManager | null>(null)

export function Provider({
  toastManager,
  ...rest
}: ComponentProps<typeof BaseToast.Provider>) {
  const [manager] = useState(
    () => toastManager ?? BaseToast.createToastManager(),
  )
  return (
    <ToastManagerContext.Provider value={manager}>
      <BaseToast.Provider toastManager={manager} {...rest} />
    </ToastManagerContext.Provider>
  )
}

/** Null outside a `Toast.Provider`, for primitives that must work standalone. */
export function useOptionalToast() {
  return use(ToastManagerContext)
}

export function useToast() {
  const manager = useOptionalToast()
  if (!manager) {
    throw new Error('useToast must be used within a Toast.Provider')
  }
  return manager
}
