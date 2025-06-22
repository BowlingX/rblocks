import {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  TemplatesType,
} from '@rjsf/utils'
import FieldTemplate from './field-template'
import BaseInputTemplate from './base-input-template'

export function generateTemplates<
  T = any,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = any,
>(): Partial<TemplatesType<T, S, F>> {
  return {
    FieldTemplate,
    BaseInputTemplate,
  }
}

export default generateTemplates()
