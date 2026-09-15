import { type ReactNode, createContext, use } from 'react'

const EMPTY_ERRORS: string[] = []

const FieldRawErrorsContext = createContext<string[]>(EMPTY_ERRORS)

export function FieldRawErrorsProvider({
  value,
  children,
}: {
  value: string[]
  children: ReactNode
}) {
  return <FieldRawErrorsContext value={value}>{children}</FieldRawErrorsContext>
}

export function useFieldRawErrors() {
  return use(FieldRawErrorsContext)
}
