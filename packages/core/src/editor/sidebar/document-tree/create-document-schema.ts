import { useMemo } from 'react'

import type { IntlShape } from 'react-intl'

import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { nodeNameField, slugField } from '#editor/create-node'
import { locationField } from '#editor/tree-location'
import { type PropsOf, defineComponent, field } from '#schema'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'

import { messages } from './create-document-schema.lang.js'

export interface DocumentTypeOption {
  type: string
  displayLabel?: string
}

export function useDocumentTypeOptions() {
  const { documentTypeRegistry } = useWorkspaceConfig()
  return useMemo<DocumentTypeOption[]>(
    () => Object.values(documentTypeRegistry ?? {}),
    [documentTypeRegistry],
  )
}

/** With `homepage`, an empty slug is allowed and creates the homepage. */
export function documentSlugField(intl: IntlShape, homepage = false) {
  return slugField(intl, {
    allowEmpty: homepage,
    placeholder: intl.formatMessage(
      homepage ? messages.slugHomepagePlaceholder : messages.slugPlaceholder,
    ),
  })
}

export function documentTypeField(
  intl: IntlShape,
  documentTypes: readonly DocumentTypeOption[],
) {
  if (documentTypes.length === 0) return null
  return field.enum({
    label: intl.formatMessage(messages.typeLabel),
    widget: 'select',
    options: documentTypes.map((schema) => ({
      value: schema.type,
      label: schema.displayLabel ?? schema.type,
    })),
  })
}

export function buildCreateDocumentDefinition(
  intl: IntlShape,
  documentTypes: readonly DocumentTypeOption[],
  homepage = false,
) {
  const name = nodeNameField(intl)
  const parent = locationField(intl)
  const slug = documentSlugField(intl, homepage)
  const type = documentTypeField(intl, documentTypes)

  if (!type) {
    return defineComponent({
      type: 'createDocument',
      props: field.object({ name, parent, slug }),
    })
  }

  return defineComponent({
    type: 'createDocument',
    props: field.object({ name, parent, slug, type }),
  })
}

export function buildCreateDocumentSchemaProps(
  intl: IntlShape,
  documentTypes: readonly DocumentTypeOption[],
  homepage = false,
) {
  return componentSchemaToFormSchemaProps(
    buildCreateDocumentDefinition(intl, documentTypes, homepage),
  )
}

export type CreateDocumentFormData = PropsOf<
  ReturnType<typeof buildCreateDocumentDefinition>
>
