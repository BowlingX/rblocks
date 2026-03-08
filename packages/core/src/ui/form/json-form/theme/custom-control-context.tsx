'use client'

import { type ComponentType, createContext, type ReactNode, use } from 'react'

export interface CustomControlProps<T = unknown> {
  /** The current field value */
  value: T
  /** Update the field value */
  onChange: (value: T) => void
  /** Call when the control gains focus */
  onFocus: () => void
  /** Call when the control loses focus */
  onBlur: () => void
  /** The RJSF field id — place on a focusable element for navigation support */
  id: string
  disabled?: boolean
  readOnly?: boolean
  placeholder?: string
  /** Custom options from the control config */
  options?: Record<string, unknown>
}

type CustomControlsInput = Record<
  string,
  // biome-ignore lint/suspicious/noExplicitAny: required for contravariant ComponentType matching
  ComponentType<CustomControlProps<any>>
>

const CustomControlContext = createContext<CustomControlsInput | null>(null)

export function useCustomControlContext() {
  return use(CustomControlContext)
}

export function defineCustomControls<const M extends CustomControlsInput>(
  controls: M,
) {
  return controls
}

export function CustomControlProvider({
  children,
  controls,
}: {
  children: ReactNode
  controls: CustomControlsInput
}) {
  return (
    <CustomControlContext value={controls}>{children}</CustomControlContext>
  )
}
