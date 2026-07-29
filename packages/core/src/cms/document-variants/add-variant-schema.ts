import { type IntlShape } from 'react-intl'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { type PropsOf, defineComponent, field } from '#schema'

import { variantDisplayNameField } from './variant-schema.js'

function createAddVariantDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'documentVariantDraft',
    props: field.object({
      displayName: variantDisplayNameField(intl),
    }),
  })
}

export function useAddVariantSchemaProps() {
  return useFormSchemaProps(createAddVariantDefinition)
}

export type AddVariantFormData = PropsOf<
  ReturnType<typeof createAddVariantDefinition>
>
