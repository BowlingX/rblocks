'use client'

import { useMemo } from 'react'

import { useQuery } from '@apollo/client/react'

import type { DocumentTypeRegistry } from '#schema'

import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { TemplateDraftQuery } from '#cms/template-tree'
import { withFormDefaults } from '#ui/form/json-form'
import {
  type ConvertedSchema,
  createFormSchemaProps,
} from '#ui/form/json-form/json-schema'
import { ownValue } from '#utils/own-value.js'

import type { DocumentStart } from './start-source.js'

export type PropertyValues = Record<string, unknown>

interface StartIds {
  type?: string
  templateId?: string
}

export interface StartProperties {
  typeLabel: string
  form: ConvertedSchema
  /** The names of all properties, so one the form leaves out is cleared. */
  fields: string[]
  initial: PropertyValues
}

/** Type and values of a document's draft. */
interface DraftMetadata {
  type?: string
  fields?: PropertyValues
}

/** The properties form of a type, filled with `values` or its defaults; null for a type without properties. */
export function typeProperties(
  schema: DocumentTypeRegistry[string] | null | undefined,
  values: PropertyValues | undefined = schema?.defaultMeta?.(),
): StartProperties | null {
  const fields = Object.keys(schema?.meta.shape ?? {})
  if (!schema || fields.length === 0) return null
  const form = createFormSchemaProps(schema.meta)
  return {
    typeLabel: schema.displayLabel ?? schema.type,
    form,
    fields,
    initial: withFormDefaults<PropertyValues>(form, values ?? {}),
  }
}

function useTemplateDraft(templateId: string | undefined) {
  const { data, loading, error, refetch } = useQuery(TemplateDraftQuery, {
    variables: { documentId: templateId ?? '' },
    fetchPolicy: 'network-only',
    skip: templateId === undefined,
  })
  const [variant] = data?.documentVariants?.nodes ?? []
  return {
    draft: variant?.draftMetadata as DraftMetadata | null,
    loading,
    reload: error ? refetch : null,
  }
}

/** The properties of what a document starts from: a type's defaults, or the values a template holds. */
export function useStartProperties(start: DocumentStart | null) {
  const { documentTypeRegistry: types } = useWorkspaceConfig()
  const { type, templateId }: StartIds = start ?? {}
  const { draft, loading, reload } = useTemplateDraft(templateId)
  const properties = useMemo(
    () =>
      templateId === undefined
        ? typeProperties(ownValue(types, type))
        : typeProperties(ownValue(types, draft?.type), draft?.fields ?? {}),
    [types, type, templateId, draft],
  )
  return {
    properties,
    loading,
    /** Asks once more for a template's values that did not arrive; null otherwise. */
    reload,
    /** Whether there is nothing to fill in after the details. */
    singlePage: !loading && !reload && !properties,
  }
}
