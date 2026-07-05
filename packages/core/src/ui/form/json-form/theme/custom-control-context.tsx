'use client'

import { type ComponentType, type ReactNode, createContext, use } from 'react'

export interface CustomControlProps<
  T = unknown,
  Options extends Record<string, unknown> = Record<string, unknown>,
> {
  /** The current field value */
  value: T | undefined
  /** Update the field value */
  onChange: (value: T) => void
  /** Call when the control gains focus */
  onFocus: () => void
  /** Call when the control loses focus */
  onBlur: () => void
  /**
   * The field id. **Place this on a focusable element** (`input` etc.)
   */
  id: string
  disabled?: boolean
  readOnly?: boolean
  placeholder?: string
  /** Custom options from the control config */
  options?: Options
}

export type CustomControls = Record<
  string,
  // oxlint-disable-next-line typescript/no-explicit-any
  ComponentType<CustomControlProps<any, any>>
>

const CustomControlContext = createContext<CustomControls | null>(null)

export function useCustomControlContext() {
  return use(CustomControlContext)
}

export function defineCustomControls<const M extends CustomControls>(
  controls: M,
) {
  return controls
}

export function CustomControlProvider({
  children,
  controls,
}: {
  children: ReactNode
  controls: CustomControls
}) {
  return (
    <CustomControlContext value={controls}>{children}</CustomControlContext>
  )
}
