import { type IntlShape } from 'react-intl'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { type PropsOf, defineComponent, field } from '#schema'

import {
  variantDisplayNameField,
  variantScheduleFields,
  withScheduleWindowRule,
} from './variant-schema.js'

function createDraftVariantDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'documentVariantDraft',
    props: withScheduleWindowRule(
      field.object({
        displayName: variantDisplayNameField(intl),
        ...variantScheduleFields(intl),
      }),
      intl,
    ),
  })
}

export function useDraftVariantSchemaProps() {
  return useFormSchemaProps(createDraftVariantDefinition)
}

export type DraftVariantFormData = PropsOf<
  ReturnType<typeof createDraftVariantDefinition>
>
