import { type ReactNode, createContext, use } from 'react'

interface FieldHeader {
  rawErrors: string[]
  /** Drawn after the label, e.g. an external field's refresh button. */
  suffix?: ReactNode
}

const NO_HEADER: FieldHeader = { rawErrors: [] }

/** Hands a field's errors and label suffix to templates that draw the field's header themselves. */
export const FieldHeaderContext = createContext<FieldHeader>(NO_HEADER)

export function useFieldHeader() {
  return use(FieldHeaderContext)
}
