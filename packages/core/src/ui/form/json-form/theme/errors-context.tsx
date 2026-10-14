import {
  type ReactNode,
  createContext,
  useCallback,
  use,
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
  /**
   * Becomes true after the user attempts to submit the form at least once.
   * Field templates surface errors as soon as this is true, even when the
   * field hasn't been blurred — without this, inline errors would only
   * appear after the user touches each field individually.
   */
  submitted: boolean
  markSubmitted: () => void
  resetSubmitted: () => void
}

const ErrorsContext = createContext<ErrorsContextValue | null>(null)

const SubmittedContext = createContext(false)

interface ErrorsProviderProps {
  children: ReactNode
}

export function ErrorsProvider({ children }: ErrorsProviderProps) {
  const [errors, setErrorsState] = useState<RJSFValidationError[]>([])
  const [idPrefix, setIdPrefixState] = useState('root')
  const [schema, setSchemaState] = useState<RJSFSchema | null>(null)
  const [submitted, setSubmitted] = useState(false)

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

  const markSubmitted = useCallback(() => setSubmitted(true), [])
  const resetSubmitted = useCallback(() => setSubmitted(false), [])

  const value = useMemo(
    () => ({
      errors,
      setErrors,
      idPrefix,
      setIdPrefix,
      schema,
      setSchema,
      submitted,
      markSubmitted,
      resetSubmitted,
    }),
    [
      errors,
      setErrors,
      idPrefix,
      setIdPrefix,
      schema,
      setSchema,
      submitted,
      markSubmitted,
      resetSubmitted,
    ],
  )

  return (
    <ErrorsContext value={value}>
      <SubmittedContext value={submitted}>{children}</SubmittedContext>
    </ErrorsContext>
  )
}

export function useErrors() {
  const context = use(ErrorsContext)
  if (!context) {
    throw new Error('useErrors must be used within an ErrorsProvider')
  }
  return context
}

export function useErrorsOptional() {
  return use(ErrorsContext)
}

/** Whether the user tried to submit the form; unlike `useErrors`, it does not re-render on every change to the errors. */
export function useFormSubmitted() {
  return use(SubmittedContext)
}
