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
  /** Marks the first submit attempt, after which fields show their errors before they are touched. */
  markSubmitted: () => void
  /** Whether the form-level error summary shows: always for forms that apply changes as they happen, after the first submit attempt otherwise. */
  summaryVisible: boolean
}

const ErrorsContext = createContext<ErrorsContextValue | null>(null)

const SubmittedContext = createContext(false)

interface ErrorsProviderProps {
  /** Hides the error summary until the first submit attempt, for forms with a submit button. */
  summaryAfterSubmit?: boolean
  children: ReactNode
}

export function ErrorsProvider({
  summaryAfterSubmit = false,
  children,
}: ErrorsProviderProps) {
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

  const value = useMemo(
    () => ({
      errors,
      setErrors,
      idPrefix,
      setIdPrefix,
      schema,
      setSchema,
      markSubmitted,
      summaryVisible: !summaryAfterSubmit || submitted,
    }),
    [
      errors,
      setErrors,
      idPrefix,
      setIdPrefix,
      schema,
      setSchema,
      markSubmitted,
      summaryAfterSubmit,
      submitted,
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

/** Whether the user tried to submit the form. */
export function useFormSubmitted() {
  return use(SubmittedContext)
}
