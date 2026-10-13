import { createContext } from 'react'

import type { CollectionLabel } from '#schema/field-messages.js'

/** Resolves the collection field labels generated controls show; the editor provides one over its collections. */
export const CollectionLabelContext = createContext<
  (label: CollectionLabel) => string | null | undefined
>(() => null)
