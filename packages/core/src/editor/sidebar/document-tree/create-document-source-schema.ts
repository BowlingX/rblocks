import type { IntlShape } from 'react-intl'

import { z } from 'zod'

import { type PropsOf, defineComponent, field } from '#schema'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'

import {
  buildCreateDocumentDefinition,
  type DocumentTypeOption,
  documentNameField,
  documentSlugField,
  documentTypeField,
} from './create-document-schema.js'
import { messages } from './create-document-schema.lang.js'
import { templateCustomField } from './template-tree-select-control.js'

export function buildCreateDocumentSourceDefinition(
  intl: IntlShape,
  documentTypes: readonly DocumentTypeOption[],
  hasTemplates: boolean,
) {
  const type = documentTypeField(intl, documentTypes)
  // Templates are typed presets, so the toggle needs both templates and types.
  if (!hasTemplates || !type) {
    return buildCreateDocumentDefinition(intl, documentTypes)
  }

  const name = documentNameField(intl)
  const slug = documentSlugField(intl)

  const templateId = templateCustomField(
    field.string().min(1, {
      message: intl.formatMessage(messages.templateRequired),
    }),
    {
      label: intl.formatMessage(messages.templateLabel),
      placeholder: intl.formatMessage(messages.templatePlaceholder),
      control: { name: 'templateTreeSelect' },
    },
  )

  const source = field.discriminatedUnion(
    'useTemplate',
    [
      field.object({ useTemplate: z.literal(false), type }),
      field.object({ useTemplate: z.literal(true), templateId }),
    ],
    {
      label: intl.formatMessage(messages.sourceLabel),
      description: intl.formatMessage(messages.sourceDescription),
      discriminatorLabel: intl.formatMessage(messages.useTemplateLabel),
    },
  )

  return defineComponent({
    type: 'createDocumentFromTemplate',
    props: field.object({ name, slug, source }),
  })
}

export function buildCreateDocumentSourceSchemaProps(
  intl: IntlShape,
  documentTypes: readonly DocumentTypeOption[],
  hasTemplates: boolean,
) {
  return componentSchemaToFormSchemaProps(
    buildCreateDocumentSourceDefinition(intl, documentTypes, hasTemplates),
  )
}

export type CreateDocumentSourceFormData = PropsOf<
  ReturnType<typeof buildCreateDocumentSourceDefinition>
>

export function initialSourceFormData(
  documentTypes: readonly DocumentTypeOption[],
  hasTemplates: boolean,
): CreateDocumentSourceFormData {
  const firstType = documentTypes[0]?.type
  if (hasTemplates) {
    return {
      name: '',
      slug: '',
      source: firstType
        ? { useTemplate: false, type: firstType }
        : { useTemplate: false },
    } as CreateDocumentSourceFormData
  }
  return {
    name: '',
    slug: '',
    ...(firstType ? { type: firstType } : {}),
  } as CreateDocumentSourceFormData
}

export function readSourceSelection(values: CreateDocumentSourceFormData) {
  if ('source' in values) {
    const { source } = values
    if (source.useTemplate) {
      return { type: null, templateId: source.templateId }
    }
    return { type: source.type, templateId: null }
  }
  // `buildCreateDocumentDefinition`'s shared id widens its `type`; narrow it back.
  const flatType = 'type' in values ? values.type : null
  return {
    type: typeof flatType === 'string' ? flatType : null,
    templateId: null,
  }
}
