import { type ReactNode, createContext, use } from 'react'

interface FieldHeader {
  /** The field's errors once it was changed and left, or the form was submitted; empty before. */
  rawErrors: string[]
  /** Marks the field as left, for templates that draw the field's header themselves. */
  onBlur?: () => void
  /** Drawn after the label, e.g. an external field's refresh button. */
  suffix?: ReactNode
  /** `hidden` for the value of a record entry, whose key input names it. */
  labelPosition?: 'side' | 'top' | 'hidden'
}

const NO_HEADER: FieldHeader = { rawErrors: [] }

/** Hands a field's errors and label suffix to templates that draw the field's header themselves. */
export const FieldHeaderContext = createContext<FieldHeader>(NO_HEADER)

export function useFieldHeader() {
  return use(FieldHeaderContext)
}
