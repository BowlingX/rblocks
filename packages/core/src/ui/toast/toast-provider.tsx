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

/**
 * Stable toast manager for firing notifications (`add`, `close`, `update`,
 * `promise`) without subscribing the caller to toast-list changes. Use
 * base-ui's `useToastManager` only where the live list is needed (`Toaster`).
 */
export function useToast() {
  const manager = use(ToastManagerContext)
  if (!manager) {
    throw new Error('useToast must be used within a Toast.Provider')
  }
  return manager
}
