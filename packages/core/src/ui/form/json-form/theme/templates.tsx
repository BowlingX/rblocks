import type { RJSFSchema, StrictRJSFSchema, TemplatesType } from '@rjsf/utils'

import { ArrayFieldTemplate } from '#ui/form/json-form/theme/templates/array-field'
import { ErrorListTemplate } from '#ui/form/json-form/theme/templates/error-list'

import { ArrayFieldItemTemplate } from './templates/array-field/array-field-item.js'
import { ArrayFieldItemButtonsTemplate } from './templates/array-field/array-item-buttons.js'
import { BaseInputTemplate } from './templates/base-input-template.js'
import {
  AddButton,
  ClearButton,
  CopyButton,
  RemoveButton,
} from './templates/buttons/button-templates.js'
import { DescriptionFieldTemplate } from './templates/description-field/description-field.js'
import { FieldTemplate } from './templates/field-template.js'
import { FormContextType } from './templates/form-context.js'
import { MultiSchemaFieldTemplate } from './templates/multi-schema-field-template.js'
import { ObjectFieldTemplate } from './templates/object-field/object-field.js'
import { TitleFieldTemplate } from './templates/title-field-template.js'
import { WrapIfAdditionalTemplate } from './templates/wrap-if-additional-template.js'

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
    ArrayFieldItemButtonsTemplate,
    TitleFieldTemplate,
    DescriptionFieldTemplate,
    ErrorListTemplate,
    MultiSchemaFieldTemplate,
    WrapIfAdditionalTemplate,
    ButtonTemplates: {
      AddButton,
      RemoveButton,
      CopyButton,
      ClearButton,
      SubmitButton: () => null,
      MoveDownButton: () => null,
      MoveUpButton: () => null,
    },
  }
}

export const templates = generateTemplates()
