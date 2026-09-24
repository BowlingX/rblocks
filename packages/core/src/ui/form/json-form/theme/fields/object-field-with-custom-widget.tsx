import { useCallback } from 'react'

import type { FieldProps, RJSFSchema, StrictRJSFSchema } from '@rjsf/utils'

import { getDefaultRegistry } from '@rjsf/core'
import { ID_KEY, getUiOptions, getWidget, isCustomWidget } from '@rjsf/utils'

import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'

const defaultFields = getDefaultRegistry().fields

function ObjectAsCustomWidget<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: FieldProps<T, S, F>) {
  const {
    schema,
    uiSchema,
    fieldPathId,
    name,
    disabled = false,
    readonly = false,
    autofocus = false,
    required = false,
    hideError,
    placeholder,
    onBlur,
    onFocus,
    formData,
    registry,
    rawErrors,
    onChange,
  } = props
  const { widgets, schemaUtils, globalUiOptions } = registry
  const {
    widget,
    title: uiTitle,
    ...options
  } = getUiOptions<T, S, F>(uiSchema, globalUiOptions)
  const Widget = getWidget<T, S, F>(schema, widget, widgets)
  const label = uiTitle ?? schema.title ?? name
  const displayLabel = schemaUtils.getDisplayLabel(
    schema,
    uiSchema,
    globalUiOptions,
  )

  const handleChange = useCallback(
    (value: T | undefined) => {
      onChange(value, fieldPathId.path, undefined, fieldPathId[ID_KEY])
    },
    [onChange, fieldPathId],
  )

  return (
    // oxlint-disable-next-line react/static-components -- getWidget caches its wrapper per widget
    <Widget
      id={fieldPathId[ID_KEY]}
      name={name}
      onChange={handleChange}
      onBlur={onBlur}
      onFocus={onFocus}
      options={options}
      schema={schema}
      uiSchema={uiSchema}
      registry={registry}
      value={formData}
      disabled={disabled}
      readonly={readonly}
      hideError={hideError}
      required={required}
      label={label}
      hideLabel={!displayLabel}
      placeholder={placeholder}
      autofocus={autofocus}
      rawErrors={rawErrors}
      htmlName={fieldPathId.name}
    />
  )
}

/**
 * `@rjsf/core`'s `ObjectField` ignores `ui:widget` (only `hidden` is honored),
 * so object-valued custom controls would render as nested inputs. This wrapper
 * routes custom-widget uiSchemas to the widget with the whole object value —
 * the object counterpart of the built-in `ArrayAsCustomWidget` — and delegates
 * everything else to the default field.
 */
export function ObjectFieldWithCustomWidget<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: FieldProps<T, S, F>) {
  if (isCustomWidget(props.uiSchema)) {
    return <ObjectAsCustomWidget {...props} />
  }
  const DefaultObjectField = defaultFields['ObjectField']!
  return <DefaultObjectField {...(props as unknown as FieldProps)} />
}
