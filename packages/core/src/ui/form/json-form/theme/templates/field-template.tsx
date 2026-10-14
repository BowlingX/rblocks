import { useCallback, useMemo, useState } from 'react'

import {
  type FieldTemplateProps,
  type FormContextType,
  type RJSFSchema,
  type StrictRJSFSchema,
  type UIOptionsType,
  type UiSchema,
  getTemplate,
  getUiOptions,
  isCustomWidget,
} from '@rjsf/utils'

import { Field } from '#ui/form/field'
import { useErrorsOptional } from '#ui/form/json-form/theme/errors-context.jsx'
import { FieldHeaderProvider } from '#ui/form/json-form/theme/field-header-context.jsx'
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

function useFieldErrorVisibility() {
  const [touched, setTouched] = useState(false)
  const onBlur = useCallback(() => setTouched(true), [])
  const errorsCtx = useErrorsOptional()
  return { showErrors: touched || errorsCtx?.submitted === true, onBlur }
}

function FieldBody<T, S extends StrictRJSFSchema, F extends FormContextType>({
  id,
  fieldPathId,
  children,
  rawErrors = EMPTY_ERRORS,
  rawDescription,
  label,
  schema,
  uiSchema,
  uiOptions,
  showErrors,
  onBlur,
}: FieldTemplateProps<T, S, F> &
  ReturnType<typeof useFieldErrorVisibility> & {
    uiOptions: UIOptionsType<T, S, F> & {
      external?: unknown
      labelPosition?: 'side' | 'top'
    }
  }) {
  const fieldPath = fieldPathOf(fieldPathId)
  const external = Boolean(uiOptions.external)
  const suffix = useMemo(
    () =>
      external ? <ExternalFieldSuffix fieldPath={fieldPath} /> : undefined,
    [external, fieldPath],
  )
  const header = useMemo(() => ({ rawErrors, suffix }), [rawErrors, suffix])
  if (rendersOwnLabel(schema, uiSchema)) {
    return <FieldHeaderProvider value={header}>{children}</FieldHeaderProvider>
  }
  return (
    <Field
      error={showErrors ? (rawErrors[0] ?? null) : null}
      label={label}
      helperText={rawDescription}
      // NOTE: Potentially revisit this
      controlId={uiOptions.widget === 'CustomControlWidget' ? id : undefined}
      labelPosition={uiOptions.labelPosition}
      multiline={uiOptions.widget === 'TextareaWidget'}
      onBlur={onBlur}
      suffix={suffix}
    >
      {children}
    </Field>
  )
}

export function FieldTemplate<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: FieldTemplateProps<T, S, F>) {
  const {
    id,
    children,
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
  } = props
  const errorVisibility = useFieldErrorVisibility()
  const uiOptions = getUiOptions(uiSchema)
  const WrapIfAdditionalTemplate = getTemplate(
    'WrapIfAdditionalTemplate',
    registry,
    uiOptions,
  )

  if (hidden) {
    return <div className={styles['hidden']}>{children}</div>
  }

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
      <FieldBody {...props} {...errorVisibility} uiOptions={uiOptions} />
    </WrapIfAdditionalTemplate>
  )
}
