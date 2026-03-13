import { type FormProps, withTheme } from '@rjsf/core'
import type { RJSFSchema, StrictRJSFSchema } from '@rjsf/utils'
import type { ComponentType } from 'react'

import { generateTheme } from './theme'
import { FormContextType } from './templates/form-context'

export function generateForm<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(): ComponentType<FormProps<T, S, F>> {
  return withTheme<T, S, F>(generateTheme<T, S, F>())
}

export const Form = generateForm()
