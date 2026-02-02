import type {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  TemplatesType,
} from '@rjsf/utils';
import {
  AddButton,
  ClearButton,
  CopyButton,
  RemoveButton,
} from '@/lib/components/ui/form/json-form/theme/templates/buttons/button-templates';
import { ArrayFieldTemplate } from './templates/array-field';
import { ArrayFieldItemTemplate } from './templates/array-field/array-field-item';
import { BaseInputTemplate } from './templates/base-input-template';
import { DescriptionFieldTemplate } from './templates/description-field/description-field';
import { ErrorListTemplate } from './templates/error-list';
import { FieldTemplate } from './templates/field-template';
import { ObjectFieldTemplate } from './templates/object-field/object-field';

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
    ArrayFieldItemTemplate,
    DescriptionFieldTemplate,
    ErrorListTemplate,
    ButtonTemplates: {
      AddButton,
      RemoveButton,
      CopyButton,
      ClearButton,
      SubmitButton: () => null,
      // We use Drag and Drop where possible
      MoveDownButton: () => null,
      MoveUpButton: () => null,
    },
  };
}

export const templates = generateTemplates();
