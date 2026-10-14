import { createContext } from 'react'

import type { SchemaFieldLabel } from '#schema/field-messages.js'

/** Resolves the collection and document type labels generated controls show; the editor provides one over its schemas. */
export const FieldLabelContext = createContext<
  (label: SchemaFieldLabel) => string | null | undefined
>(() => null)
