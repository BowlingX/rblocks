import type {
  FormContextType,
  RJSFSchema,
  RegistryFieldsType,
  StrictRJSFSchema,
} from '@rjsf/utils'

import { ExternalField } from './fields/external-field.js'
import { NullableAnyOfField } from './fields/nullable-any-of-field.js'
import { RichTextField } from './fields/richtext-field.js'

export function generateFields<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(): RegistryFieldsType<T, S, F> {
  return {
    RichTextField,
    ExternalField,
    AnyOfField: NullableAnyOfField,
    OneOfField: NullableAnyOfField,
  }
}

export const fields = generateFields()
