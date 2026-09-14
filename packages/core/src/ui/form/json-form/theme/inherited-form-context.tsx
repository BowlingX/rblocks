'use client'

import { type ReactNode, createContext, use } from 'react'

import type { FormContextType } from './templates/form-context.js'

const InheritedFormContext = createContext<FormContextType | null>(null)

/** Form-context defaults for every `JsonForm` below, e.g. the error placement a dialog wants. */
export function FormContextProvider({
  value,
  children,
}: {
  value: FormContextType
  children: ReactNode
}) {
  return (
    <InheritedFormContext.Provider value={value}>
      {children}
    </InheritedFormContext.Provider>
  )
}

export function useInheritedFormContext() {
  return use(InheritedFormContext)
}
