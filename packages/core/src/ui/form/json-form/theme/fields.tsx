import type {
  FormContextType,
  RJSFSchema,
  RegistryFieldsType,
  StrictRJSFSchema,
} from '@rjsf/utils'

import { ExternalField } from './fields/external-field.js'
import { NullableAnyOfField } from './fields/nullable-any-of-field.js'
import { NumberField } from './fields/number-field.js'
import { ObjectFieldWithCustomWidget } from './fields/object-field-with-custom-widget.js'
import { RichTextField } from './fields/richtext-field/lazy-richtext-field.js'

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
    NumberField,
    ObjectField: ObjectFieldWithCustomWidget,
  }
}

export const fields = generateFields()
