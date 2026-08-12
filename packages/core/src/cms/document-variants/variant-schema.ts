import { type IntlShape } from 'react-intl'
import { type z } from 'zod'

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

/** Optional schedule window fields, shared across every variant form. */
export function variantScheduleFields(intl: IntlShape) {
  return {
    startAt: field
      .datetime({ label: intl.formatMessage(messages.startAtLabel) })
      .optional(),
    endAt: field
      .datetime({ label: intl.formatMessage(messages.endAtLabel) })
      .optional(),
  }
}

interface ScheduleWindowValues {
  startAt?: string | null
  endAt?: string | null
}

/** Rejects windows where `endAt` is not after `startAt`, shared across every variant form. */
export function withScheduleWindowRule<
  Schema extends z.ZodType<ScheduleWindowValues>,
>(schema: Schema, intl: IntlShape) {
  return schema.refine(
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

function createVariantItemFields(intl: IntlShape) {
  return withScheduleWindowRule(
    field.object({
      displayName: variantDisplayNameField(intl),
      rowId: field.string({ label: 'rowId', readonly: true }).optional(),
      ...variantScheduleFields(intl),
    }),
    intl,
  )
}

export function createVariantsArrayDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'documentVariantsList',
    props: field.object({
      variants: field
        .array(createVariantItemFields(intl), {
          label: intl.formatMessage(messages.variantsLabel),
          copyable: false,
          previewField: 'displayName',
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
