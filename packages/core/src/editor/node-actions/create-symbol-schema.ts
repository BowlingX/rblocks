import { type IntlShape } from 'react-intl'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { type PropsOf } from '#schema'

import { createNameOnlyDefinition } from '../name-only-schema.js'
import { messages } from './create-symbol-schema.lang.js'

function createSymbolDefinition(intl: IntlShape) {
  return createNameOnlyDefinition('createSymbol', intl, messages)
}

export function useCreateSymbolSchemaProps() {
  return useFormSchemaProps(createSymbolDefinition)
}

export type CreateSymbolFormData = PropsOf<
  ReturnType<typeof createSymbolDefinition>
>
