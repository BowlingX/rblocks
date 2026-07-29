import { type IntlShape } from 'react-intl'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { type PropsOf, defineComponent, field } from '#schema'

import { messages } from './variant-schema.lang.js'

/** Shared with the append-only Add variant form, so the two cannot drift. */
export function variantDisplayNameField(intl: IntlShape) {
  return field
    .string({
      label: intl.formatMessage(messages.displayNameLabel),
      placeholder: intl.formatMessage(messages.displayNamePlaceholder),
    })
    .min(1, { message: intl.formatMessage(messages.displayNameRequired) })
}

function createVariantItemFields(intl: IntlShape) {
  return field
    .object({
      displayName: variantDisplayNameField(intl),
      rowId: field.string({ label: 'rowId', readonly: true }).optional(),
      startAt: field
        .datetime({ label: intl.formatMessage(messages.startAtLabel) })
        .optional(),
      endAt: field
        .datetime({ label: intl.formatMessage(messages.endAtLabel) })
        .optional(),
    })
    .refine(
      (v) =>
        !v.startAt ||
        !v.endAt ||
        new Date(v.startAt).getTime() < new Date(v.endAt).getTime(),
      {
        message: intl.formatMessage(messages.endAtAfterStartAt),
        path: ['endAt'],
      },
    )
}

function createVariantsArrayDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'documentVariantsList',
    props: field.object({
      variants: field
        .array(createVariantItemFields(intl), {
          label: intl.formatMessage(messages.variantsLabel),
          copyable: false,
        })
        .min(1, { message: intl.formatMessage(messages.variantsRequired) }),
    }),
  })
}

export function useVariantsArraySchemaProps() {
  return useFormSchemaProps(createVariantsArrayDefinition)
}

export type VariantsArrayFormData = PropsOf<
  ReturnType<typeof createVariantsArrayDefinition>
>
export type VariantFormItem = VariantsArrayFormData['variants'][number]
