import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react'

import type { RJSFSchema, RJSFValidationError } from '@rjsf/utils'

interface ErrorsContextValue {
  errors: RJSFValidationError[]
  setErrors: (errors: RJSFValidationError[]) => void
  idPrefix: string
  setIdPrefix: (prefix: string) => void
  schema: RJSFSchema | null
  setSchema: (schema: RJSFSchema) => void
}

const ErrorsContext = createContext<ErrorsContextValue | null>(null)

interface ErrorsProviderProps {
  children: ReactNode
}

export function ErrorsProvider({ children }: ErrorsProviderProps) {
  const [errors, setErrorsState] = useState<RJSFValidationError[]>([])
  const [idPrefix, setIdPrefixState] = useState('root')
  const [schema, setSchemaState] = useState<RJSFSchema | null>(null)

  const setErrors = useCallback((newErrors: RJSFValidationError[]) => {
    setErrorsState((prev) => {
      if (prev.length === 0 && newErrors.length === 0) return prev
      if (
        prev.length === newErrors.length &&
        prev.every((e, i) => {
          const next = newErrors[i]!
          return e.stack === next.stack && e.property === next.property
        })
      )
        return prev
      return newErrors
    })
  }, [])

  const setIdPrefix = useCallback((prefix: string) => {
    setIdPrefixState((prev) => (prev === prefix ? prev : prefix))
  }, [])

  const setSchema = useCallback((newSchema: RJSFSchema) => {
    setSchemaState((prev) => (prev === newSchema ? prev : newSchema))
  }, [])

  const value = useMemo(
    () => ({ errors, setErrors, idPrefix, setIdPrefix, schema, setSchema }),
    [errors, setErrors, idPrefix, setIdPrefix, schema, setSchema],
  )

  return (
    <ErrorsContext.Provider value={value}>{children}</ErrorsContext.Provider>
  )
}

export function useErrors() {
  const context = useContext(ErrorsContext)
  if (!context) {
    throw new Error('useErrors must be used within an ErrorsProvider')
  }
  return context
}

export function useErrorsOptional() {
  return useContext(ErrorsContext)
}
