import {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  TemplatesType,
} from '@rjsf/utils'
import FieldTemplate from './templates/field-template'
import BaseInputTemplate from './templates/base-input-template'

export function generateTemplates<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(): Partial<TemplatesType<T, S, F>> {
  return {
    FieldTemplate,
    BaseInputTemplate,
  }
}

export default generateTemplates()
