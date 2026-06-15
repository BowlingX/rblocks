import type { IntlShape } from 'react-intl'

import {
  type PropsOf,
  componentSchemaToFormSchemaProps,
  defineComponent,
  field,
} from '#schema'

import { messages } from './create-document-schema.lang.js'

export interface DocumentTypeOption {
  type: string
  displayLabel?: string
}

export function buildCreateDocumentDefinition(
  intl: IntlShape,
  documentTypes: readonly DocumentTypeOption[],
) {
  const name = field
    .string({
      label: intl.formatMessage(messages.nameLabel),
      placeholder: intl.formatMessage(messages.namePlaceholder),
    })
    .min(1, { message: intl.formatMessage(messages.nameRequired) })
  const slug = field
    .string({
      label: intl.formatMessage(messages.slugLabel),
      placeholder: intl.formatMessage(messages.slugPlaceholder),
    })
    .min(1, { message: intl.formatMessage(messages.slugRequired) })

  if (documentTypes.length === 0) {
    return defineComponent({
      type: 'createDocument',
      props: field.object({ name, slug }),
    })
  }

  const type = field.enum({
    label: intl.formatMessage(messages.typeLabel),
    widget: 'select',
    options: documentTypes.map((schema) => ({
      value: schema.type,
      label: schema.displayLabel ?? schema.type,
    })),
  })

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
