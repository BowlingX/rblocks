import { useCallback, useState } from 'react'

import {
  type FieldTemplateProps,
  type FormContextType,
  type RJSFSchema,
  type StrictRJSFSchema,
  type UiSchema,
  getTemplate,
  getUiOptions,
  isCustomWidget,
} from '@rjsf/utils'

import { Field } from '#ui/form/field'
import { useErrorsOptional } from '#ui/form/json-form/theme/errors-context.jsx'
import { FieldRawErrorsProvider } from '#ui/form/json-form/theme/field-raw-errors-context.jsx'
import { ExternalFieldSuffix } from '#ui/form/json-form/theme/fields/external-field-status.jsx'
import { fieldPathOf } from '#ui/form/json-form/theme/templates/object-field/utils.js'

import styles from './field-template.module.css'

const EMPTY_ERRORS: string[] = []

function rendersOwnLabel<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
>(schema: S, uiSchema?: UiSchema<T, S, F>) {
  if (schema.anyOf || getUiOptions(uiSchema).widget === 'RadioWidget') {
    return true
  }
  const structural =
    schema.type === 'object' || (schema.type === 'array' && !schema.uniqueItems)
  return structural && !isCustomWidget(uiSchema)
}

export function FieldTemplate<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  id,
  fieldPathId,
  children,
  rawErrors = EMPTY_ERRORS,
  rawDescription,
  classNames,
  style,
  disabled,
  label,
  hidden,
  displayLabel,
  readonly,
  onRemoveProperty,
  onKeyRenameBlur,
  onKeyRename,
  required,
  schema,
  uiSchema,
  registry,
}: FieldTemplateProps<T, S, F>) {
  const uiOptions = getUiOptions(uiSchema)
  const WrapIfAdditionalTemplate = getTemplate<
    'WrapIfAdditionalTemplate',
    T,
    S,
    F
  >('WrapIfAdditionalTemplate', registry, uiOptions)

  const [touched, setTouched] = useState(false)
  const handleBlur = useCallback(() => setTouched(true), [])
  const errorsCtx = useErrorsOptional()
  const showErrors = touched || errorsCtx?.submitted === true

  if (hidden) {
    return <div className={styles['hidden']}>{children}</div>
  }

  const isExternalField = !!(uiOptions as Record<string, unknown>)['external']
  const isCustomControl = uiOptions.widget === 'CustomControlWidget'
  const labelPosition = (uiOptions as Record<string, unknown>)[
    'labelPosition'
  ] as 'side' | 'top' | undefined

  return (
    // oxlint-disable-next-line react/static-components -- stable RJSF registry template
    <WrapIfAdditionalTemplate
      classNames={classNames}
      style={style}
      disabled={disabled}
      id={id}
      label={label}
      displayLabel={displayLabel}
      onKeyRename={onKeyRename}
      onKeyRenameBlur={onKeyRenameBlur}
      onRemoveProperty={onRemoveProperty}
      rawDescription={rawDescription}
      readonly={readonly}
      required={required}
      schema={schema}
      uiSchema={uiSchema}
      registry={registry}
    >
      {rendersOwnLabel(schema, uiSchema) ? (
        <FieldRawErrorsProvider value={rawErrors}>
          {children}
        </FieldRawErrorsProvider>
      ) : (
        <Field
          error={showErrors && rawErrors.length > 0 ? rawErrors[0] : null}
          label={label}
          helperText={rawDescription}
          // NOTE: Potentially revisit this
          controlId={isCustomControl ? id : undefined}
          labelPosition={labelPosition}
          multiline={uiOptions.widget === 'TextareaWidget'}
          onBlur={handleBlur}
          suffix={
            isExternalField ? (
              <ExternalFieldSuffix fieldPath={fieldPathOf(fieldPathId)} />
            ) : undefined
          }
        >
          {children}
        </Field>
      )}
    </WrapIfAdditionalTemplate>
  )
}
