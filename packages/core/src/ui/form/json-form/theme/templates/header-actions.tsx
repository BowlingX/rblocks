import type { ReactNode } from 'react'

import { useFieldHeader } from '#ui/form/json-form/theme/field-header-context.jsx'
import { inlineRow } from '#ui/shared/inline-row.js'

/** Buttons in a field's own header, followed by its suffix such as an external field's refresh button. */
export function HeaderActions({ children }: { children?: ReactNode }) {
  const { suffix } = useFieldHeader()
  if (!children && !suffix) return null
  return (
    <div className={inlineRow()}>
      {children}
      {suffix}
    </div>
  )
}
