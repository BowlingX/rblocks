import { type ReactNode, createContext, useContext } from 'react'

const EMPTY_ERRORS: string[] = []

const FieldRawErrorsContext = createContext<string[]>(EMPTY_ERRORS)

export function FieldRawErrorsProvider({
  value,
  children,
}: {
  value: string[]
  children: ReactNode
}) {
  return (
    <FieldRawErrorsContext.Provider value={value}>
      {children}
    </FieldRawErrorsContext.Provider>
  )
}

export function useFieldRawErrors() {
  return useContext(FieldRawErrorsContext)
}
