import type {
  FormContextType,
  RegistryFieldsType,
  RJSFSchema,
  StrictRJSFSchema,
} from '@rjsf/utils'
import { ExternalField } from './fields/external-field'
import { NullableAnyOfField } from './fields/nullable-any-of-field'
import { RichTextField } from './fields/richtext-field'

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
