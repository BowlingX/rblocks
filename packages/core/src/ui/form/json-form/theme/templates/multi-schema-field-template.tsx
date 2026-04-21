import {
  type FormContextType,
  type MultiSchemaFieldTemplateProps,
  type RJSFSchema,
  type StrictRJSFSchema,
  getUiOptions,
} from '@rjsf/utils'

import { Field } from '#ui/form/field'
import { useFieldRawErrors } from '#ui/form/json-form/theme/field-raw-errors-context.jsx'

import styles from './multi-schema-field-template.module.css'

export function MultiSchemaFieldTemplate<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  selector,
  optionSchemaField,
  schema,
  uiSchema,
}: MultiSchemaFieldTemplateProps<T, S, F>) {
  const uiOptions = getUiOptions<T, S, F>(uiSchema)
  const label = (uiOptions.title as string) ?? schema.title
  const description = uiOptions.description as string | undefined
  const rawErrors = useFieldRawErrors()
  const error = rawErrors.length > 0 ? rawErrors[0] : null

  return (
    <div className={styles['root']}>
      <Field label={label} helperText={description} error={error}>
        {selector}
      </Field>
      {optionSchemaField}
    </div>
  )
}
