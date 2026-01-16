import type {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  TemplatesType,
} from '@rjsf/utils';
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
    // TODO: Check what Buttons we need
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
