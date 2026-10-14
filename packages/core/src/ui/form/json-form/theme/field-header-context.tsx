import { type ReactNode, createContext, use } from 'react'

interface FieldHeader {
  rawErrors: string[]
  /** Drawn after the label, e.g. an external field's refresh button. */
  suffix?: ReactNode
}

const NO_HEADER: FieldHeader = { rawErrors: [] }

const FieldHeaderContext = createContext<FieldHeader>(NO_HEADER)

/** Hands a field's errors and label suffix to templates that draw the field's header themselves. */
export function FieldHeaderProvider({
  value,
  children,
}: {
  value: FieldHeader
  children: ReactNode
}) {
  return <FieldHeaderContext value={value}>{children}</FieldHeaderContext>
}

export function useFieldHeader() {
  return use(FieldHeaderContext)
}
