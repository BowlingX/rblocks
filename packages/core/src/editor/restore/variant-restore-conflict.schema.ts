import type { IntlShape } from 'react-intl'

import { type PropsOf, defineComponent, field } from '#schema'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'

import { messages } from './variant-restore-conflict.schema.lang.js'

export interface VariantOption {
  value: string
  label: string
}

export function buildVariantRestoreDefinition(
  intl: IntlShape,
  options: readonly VariantOption[],
) {
  return defineComponent({
    type: 'variantRestore',
    props: field.object({
      variant: field.enum({
        label: intl.formatMessage(messages.variantLabel),
        widget: 'select',
        options: options.map((option) => ({
          value: option.value,
          label: option.label,
        })),
      }),
    }),
  })
}

export function buildVariantRestoreSchemaProps(
  intl: IntlShape,
  options: readonly VariantOption[],
) {
  return componentSchemaToFormSchemaProps(
    buildVariantRestoreDefinition(intl, options),
  )
}

export type VariantRestoreFormData = PropsOf<
  ReturnType<typeof buildVariantRestoreDefinition>
>
