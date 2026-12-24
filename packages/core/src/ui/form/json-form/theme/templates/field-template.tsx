import { useCallback, useEffect, useMemo, useState } from 'react'

import {
  ADDITIONAL_PROPERTY_FLAG,
  type FieldPathId,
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
import { cx } from 'cva'
import { isEqual } from 'es-toolkit'

import { Field } from '#ui/form/field'
import { useFormSubmitted } from '#ui/form/json-form/theme/errors-context.jsx'
import { FieldHeaderContext } from '#ui/form/json-form/theme/field-header-context.jsx'
import { useFieldInfo } from '#ui/form/json-form/theme/field-info-context.jsx'
import { ExternalFieldSuffix } from '#ui/form/json-form/theme/fields/external-field-status.jsx'
import {
  classifyProperty,
  fieldPathOf,
} from '#ui/form/json-form/theme/templates/object-field/utils.js'
import { useYjsFormContext } from '#ui/form/json-form/theme/yjs-form-context.js'

import styles from './field-template.module.css'

const EMPTY_ERRORS: string[] = []

function useRegisteredFieldPath(fieldPathId: FieldPathId) {
  const register = useYjsFormContext()?.registerFieldPath
  useEffect(
    () => register?.(fieldPathId.$id, fieldPathId.path),
    [register, fieldPathId],
  )
}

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

function useChanged(value: unknown) {
  const [initial] = useState(value)
  const [changed, setChanged] = useState(false)
  if (!changed && value !== initial && !isEqual(value, initial)) {
    setChanged(true)
  }
  return changed
}

function useFieldErrorVisibility(value: unknown) {
  const changed = useChanged(value)
  const [left, setLeft] = useState(false)
  const onBlur = useCallback(() => {
    if (changed) setLeft(true)
  }, [changed])
  const submitted = useFormSubmitted()
  return { showErrors: left || submitted, onBlur }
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
  const info = useFieldInfo(fieldPath)
  const { external } = uiOptions
  const labelPosition =
    ADDITIONAL_PROPERTY_FLAG in schema
      ? ('hidden' as const)
      : uiOptions.labelPosition
  const header = useMemo(
    () => ({
      rawErrors: showErrors ? rawErrors : EMPTY_ERRORS,
      info,
      onBlur,
      suffix: external ? (
        <ExternalFieldSuffix fieldPath={fieldPath} />
      ) : undefined,
      labelPosition,
    }),
    [showErrors, rawErrors, info, onBlur, external, fieldPath, labelPosition],
  )
  if (rendersOwnLabel(schema, uiSchema)) {
    return <FieldHeaderContext value={header}>{children}</FieldHeaderContext>
  }
  return (
    <Field
      error={showErrors ? (rawErrors[0] ?? null) : null}
      label={label}
      helperText={rawDescription}
      // NOTE: Potentially revisit this
      controlId={uiOptions.widget === 'CustomControlWidget' ? id : undefined}
      labelPosition={labelPosition}
      multiline={uiOptions.widget === 'TextareaWidget'}
      onBlur={onBlur}
      suffix={header.suffix}
      info={info}
    >
      {children}
    </Field>
  )
}

function wrapperClassNames<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
>({ classNames, schema, uiSchema }: FieldTemplateProps<T, S, F>) {
  return classifyProperty(schema, uiSchema) === 'framed'
    ? cx(classNames, styles['framed'])
    : classNames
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
  const errorVisibility = useFieldErrorVisibility(props.formData)
  useRegisteredFieldPath(props.fieldPathId)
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
      classNames={wrapperClassNames(props)}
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
