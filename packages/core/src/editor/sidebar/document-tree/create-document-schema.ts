import type { IntlShape } from 'react-intl'

import { SLUG_PATTERN } from '#cms/tree-core'
import { errorMessages } from '#errors/error-messages.js'
import { type PropsOf, defineComponent, field } from '#schema'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'

import { messages } from './create-document-schema.lang.js'

export interface DocumentTypeOption {
  type: string
  displayLabel?: string
}

export function documentNameField(intl: IntlShape) {
  return field
    .string({
      label: intl.formatMessage(messages.nameLabel),
      placeholder: intl.formatMessage(messages.namePlaceholder),
    })
    .min(1, { message: intl.formatMessage(messages.nameRequired) })
}

export function documentSlugField(intl: IntlShape) {
  return field
    .string({
      label: intl.formatMessage(messages.slugLabel),
      placeholder: intl.formatMessage(messages.slugPlaceholder),
    })
    .min(1, { message: intl.formatMessage(messages.slugRequired) })
    .regex(SLUG_PATTERN, {
      message: intl.formatMessage(errorMessages.INVALID_SLUG),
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
) {
  const name = documentNameField(intl)
  const slug = documentSlugField(intl)
  const type = documentTypeField(intl, documentTypes)

  if (!type) {
    return defineComponent({
      type: 'createDocument',
      props: field.object({ name, slug }),
    })
  }

  return defineComponent({
    type: 'createDocument',
    props: field.object({ name, slug, type }),
  })
}

export function buildCreateDocumentSchemaProps(
  intl: IntlShape,
  documentTypes: readonly DocumentTypeOption[],
) {
  return componentSchemaToFormSchemaProps(
    buildCreateDocumentDefinition(intl, documentTypes),
  )
}

export type CreateDocumentFormData = PropsOf<
  ReturnType<typeof buildCreateDocumentDefinition>
>
