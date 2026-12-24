import {
  type FormContextType,
  type MultiSchemaFieldTemplateProps,
  type RJSFSchema,
  type StrictRJSFSchema,
  getUiOptions,
} from '@rjsf/utils'

import { Field } from '#ui/form/field'
import { useFieldHeader } from '#ui/form/json-form/theme/field-header-context.jsx'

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
  const { rawErrors, info, onBlur, suffix, labelPosition } = useFieldHeader()
  const error = rawErrors.length > 0 ? rawErrors[0] : null

  return (
    <div className={styles['root']}>
      <Field
        label={label}
        helperText={description}
        error={error}
        info={info}
        suffix={suffix}
        labelPosition={labelPosition}
        onBlur={onBlur}
      >
        {selector}
      </Field>
      {optionSchemaField}
    </div>
  )
}
