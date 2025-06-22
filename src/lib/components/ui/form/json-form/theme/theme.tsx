import { ThemeProps } from '@rjsf/core'
import { FormContextType, RJSFSchema, StrictRJSFSchema } from '@rjsf/utils'

import { generateTemplates } from './templates'

export function generateTheme<
  T = any,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = any,
>(): ThemeProps<T, S, F> {
  return {
    templates: generateTemplates<T, S, F>(),
  }
}

export default generateTheme()
