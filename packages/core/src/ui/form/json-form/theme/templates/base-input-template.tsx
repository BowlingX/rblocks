import { type ChangeEvent, type FocusEvent, useCallback, useMemo } from 'react'

import {
  type BaseInputTemplateProps,
  type FormContextType,
  type InputPropsType,
  type RJSFSchema,
  type StrictRJSFSchema,
  examplesId,
  getInputProps,
  getSchemaType,
} from '@rjsf/utils'
import { uniq } from 'es-toolkit'

import type { EmptyValue } from '#ui/form/json-form/json-schema'

import { CopyButton } from '#ui/copy-button'
import { Input } from '#ui/form/input'
import {
  resolveEmptyValue,
  type TextWidgetOptions,
} from '#ui/form/json-form/theme/widget-utils.js'
import { NumberField } from '#ui/form/number-field'
import { SecretInput } from '#ui/form/secret-input'

function datalistExamples(schema: StrictRJSFSchema) {
  if (!Array.isArray(schema.examples)) return null
  const examples = schema.examples as string[]
  return uniq(
    schema.default ? [...examples, schema.default as string] : examples,
  )
}

function textOptionProps({ mono, copy }: TextWidgetOptions, value: unknown) {
  return {
    mono,
    endAction: copy ? <CopyButton value={String(value ?? '')} /> : undefined,
  }
}

function useEmptyValue(emptyValue: EmptyValue | undefined) {
  return useMemo(() => resolveEmptyValue(emptyValue), [emptyValue])
}

function inputPropsOf<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
>({
  extraProps,
  schema,
  type,
  options,
}: BaseInputTemplateProps<T, S, F>): InputPropsType {
  return { ...extraProps, ...getInputProps<T, S, F>(schema, type, options) }
}

/**
 * Template behind the `<input>`-based widgets of the core theme, which differ
 * by `type` and callbacks only.
 */
export function BaseInputTemplate<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: BaseInputTemplateProps<T, S, F>) {
  const { type, options, schema } = props
  const schemaType = getSchemaType(schema)
  const isNumeric =
    !type &&
    !options.inputType &&
    (schemaType === 'number' || schemaType === 'integer')
  return isNumeric ? (
    <NumberInputTemplate {...props} />
  ) : (
    <TextInputTemplate {...props} />
  )
}

function NumberInputTemplate<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
>(props: BaseInputTemplateProps<T, S, F>) {
  const {
    id,
    placeholder,
    readonly,
    disabled,
    value,
    onChange,
    onBlur,
    onFocus,
    options,
    schema,
    children,
  } = props
  const { step } = inputPropsOf(props)
  const emptyValue = useEmptyValue(options.emptyValue)

  const handleChange = useCallback(
    (newValue: number | null) => {
      onChange(newValue === null ? emptyValue : newValue)
    },
    [onChange, emptyValue],
  )
  const handleBlur = useCallback(() => {
    onBlur(id, value)
  }, [id, onBlur, value])
  const handleFocus = useCallback(() => {
    onFocus(id, value)
  }, [id, onFocus, value])

  return (
    <>
      <NumberField
        id={id}
        placeholder={placeholder}
        disabled={disabled}
        readOnly={readonly}
        value={(value ?? null) as number | null}
        onValueChange={handleChange}
        onBlur={handleBlur}
        onFocus={handleFocus}
        min={schema.minimum}
        max={schema.maximum}
        step={typeof step === 'number' ? step : undefined}
        unit={options['unit'] as string | undefined}
      />
      {children}
    </>
  )
}

function TextInputTemplate<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
>(props: BaseInputTemplateProps<T, S, F>) {
  const {
    id,
    placeholder,
    required,
    readonly,
    disabled,
    value,
    onChange,
    onChangeOverride,
    onBlur,
    onFocus,
    autofocus,
    options,
    schema,
    children,
  } = props
  const inputProps = inputPropsOf(props)
  const emptyValue = useEmptyValue(options.emptyValue)

  const handleChange = useCallback(
    ({ target: { value: next } }: ChangeEvent<HTMLInputElement>) =>
      onChange(next === '' ? emptyValue : next),
    [onChange, emptyValue],
  )
  const handleBlur = useCallback(
    ({ target }: FocusEvent<HTMLInputElement>) => onBlur(id, target?.value),
    [id, onBlur],
  )
  const handleFocus = useCallback(
    ({ target }: FocusEvent<HTMLInputElement>) => onFocus(id, target?.value),
    [id, onFocus],
  )
  const handleClear = useCallback(() => {
    onChange(emptyValue)
  }, [onChange, emptyValue])

  const isSecret = inputProps.type === 'password'
  const examples = datalistExamples(schema)
  const TextInput = isSecret ? SecretInput : Input
  const variantProps = isSecret
    ? { isSet: Boolean(options['secretIsSet']) }
    : textOptionProps(options as TextWidgetOptions, value)

  return (
    <>
      <TextInput
        id={id}
        name={id}
        placeholder={placeholder}
        // oxlint-disable-next-line jsx_a11y/no-autofocus
        autoFocus={autofocus}
        required={required}
        disabled={disabled}
        readOnly={readonly}
        clearable={'emptyValue' in options && !readonly}
        onClear={handleClear}
        list={schema.examples ? examplesId(id) : undefined}
        {...variantProps}
        {...inputProps}
        value={value || value === 0 ? value : ''}
        onChange={onChangeOverride || handleChange}
        onBlur={handleBlur}
        onFocus={handleFocus}
      />
      {children}
      {examples ? (
        <datalist id={examplesId(id)}>
          {examples.map((example) => (
            <option key={example} value={example}>
              {example}
            </option>
          ))}
        </datalist>
      ) : null}
    </>
  )
}
