import type { ComponentType, ReactElement } from 'react'

import type { RJSFSchema, StrictRJSFSchema } from '@rjsf/utils'

import { type FormProps, withTheme } from '@rjsf/core'

import { FormContextType } from './templates/form-context.js'
import { generateTheme } from './theme.js'

export function generateForm<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(): ComponentType<FormProps<T, S, F>> {
  return withTheme<T, S, F>(generateTheme<T, S, F>())
}

export type FormComponent = <T = unknown>(
  props: FormProps<T, RJSFSchema, FormContextType>,
) => ReactElement | null

export const Form = generateForm() as unknown as FormComponent
