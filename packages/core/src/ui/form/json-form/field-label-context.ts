import { createContext, use, useMemo } from 'react'

import { useIntl } from 'react-intl'

import {
  isSchemaFieldLabel,
  type SchemaFieldLabel,
} from '#schema/field-messages.js'

import type { ResolveFieldLabel } from './json-schema/ui-messages.js'

/** Resolves the collection and document type labels generated controls show; the editor provides one over its schemas. */
export const FieldLabelContext = createContext<
  (label: SchemaFieldLabel) => string | null | undefined
>(() => null)

/** Resolves recorded label sources in the current language: collection and document type labels through {@link FieldLabelContext}, messages through intl. */
export function useLabelSourceResolver(): ResolveFieldLabel {
  const intl = useIntl()
  const fieldLabel = use(FieldLabelContext)
  return useMemo(
    () => (source) =>
      isSchemaFieldLabel(source)
        ? fieldLabel(source)
        : intl.formatMessage(source),
    [intl, fieldLabel],
  )
}
