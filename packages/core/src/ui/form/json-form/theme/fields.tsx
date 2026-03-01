import type {
  FormContextType,
  RegistryFieldsType,
  RJSFSchema,
  StrictRJSFSchema,
} from '@rjsf/utils'
import { ExternalField } from './fields/external-field'
import { RichTextField } from './fields/richtext-field'

export function generateFields<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(): RegistryFieldsType<T, S, F> {
  return {
    RichTextField,
    ExternalField,
  }
}

export const fields = generateFields()
