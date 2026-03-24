import type { ThemeProps } from '@rjsf/core'
import type { RJSFSchema, StrictRJSFSchema } from '@rjsf/utils'

import { generateFields } from './fields'
import { generateTemplates } from './templates'
import { generateWidgets } from './widgets'
import { FormContextType } from './templates/form-context'

export function generateTheme<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(): ThemeProps<T, S, F> {
  return {
    fields: generateFields<T, S, F>(),
    widgets: generateWidgets<T, S, F>(),
    templates: generateTemplates<T, S, F>(),
  }
}

export const theme = generateTheme()
