import type {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  TemplatesType,
} from '@rjsf/utils';
import { ArrayFieldTemplate } from './templates/array-field';
import BaseInputTemplate from './templates/base-input-template';
import FieldTemplate from './templates/field-template';
import ObjectFieldTemplate from './templates/object-field/object-field';

export function generateTemplates<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(): Partial<TemplatesType<T, S, F>> {
  return {
    FieldTemplate,
    BaseInputTemplate,
    ObjectFieldTemplate,
    ArrayFieldTemplate,
    // Buttons are handled inline by ArrayFieldTemplate (drag handles + icon buttons)
    // These return null because we don't use the default RJSF button rendering
    ButtonTemplates: {
      AddButton: () => null,
      CopyButton: () => null,
      MoveUpButton: () => null,
      MoveDownButton: () => null,
      RemoveButton: () => null,
      SubmitButton: () => null,
    },
  };
}

export default generateTemplates();
