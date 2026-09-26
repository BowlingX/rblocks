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

/**
 * Template behind the `<input>`-based widgets of the core theme, which differ
 * by `type` and callbacks only.
 */
export function BaseInputTemplate<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  id,
  placeholder,
  required,
  readonly,
  disabled,
  type,
  value,
  onChange,
  onChangeOverride,
  onBlur,
  onFocus,
  autofocus,
  options,
  schema,
  children,
  extraProps,
}: BaseInputTemplateProps<T, S, F>) {
  const inputProps: InputPropsType = {
    ...extraProps,
    ...getInputProps<T, S, F>(schema, type, options),
  }

  const schemaType = getSchemaType(schema)
  const isNumeric =
    !type &&
    !options.inputType &&
    (schemaType === 'number' || schemaType === 'integer')

  const clearable = 'emptyValue' in options

  const emptyValue = useMemo(
    () => resolveEmptyValue(options.emptyValue),
    [options.emptyValue],
  )

  const _onChange = useCallback(
    ({ target: { value: next } }: ChangeEvent<HTMLInputElement>) =>
      onChange(next === '' ? emptyValue : next),
    [onChange, emptyValue],
  )
  const _onBlur = useCallback(
    ({ target }: FocusEvent<HTMLInputElement>) => onBlur(id, target?.value),
    [id, onBlur],
  )
  const _onFocus = useCallback(
    ({ target }: FocusEvent<HTMLInputElement>) => onFocus(id, target?.value),
    [id, onFocus],
  )
  const _onClear = useCallback(() => {
    onChange(emptyValue)
  }, [onChange, emptyValue])

  const handleNumberChange = useCallback(
    (newValue: number | null) => {
      onChange(newValue === null ? emptyValue : newValue)
    },
    [onChange, emptyValue],
  )

  const handleNumberBlur = useCallback(() => {
    onBlur(id, value)
  }, [id, onBlur, value])

  const handleNumberFocus = useCallback(() => {
    onFocus(id, value)
  }, [id, onFocus, value])

  if (isNumeric) {
    return (
      <>
        <NumberField
          id={id}
          placeholder={placeholder}
          disabled={disabled}
          readOnly={readonly}
          value={(value ?? null) as number | null}
          onValueChange={handleNumberChange}
          onBlur={handleNumberBlur}
          onFocus={handleNumberFocus}
          min={schema.minimum}
          max={schema.maximum}
          step={
            typeof inputProps.step === 'number' ? inputProps.step : undefined
          }
          unit={options['unit'] as string | undefined}
        />
        {children}
      </>
    )
  }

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
        clearable={clearable && !readonly}
        onClear={_onClear}
        list={schema.examples ? examplesId(id) : undefined}
        {...variantProps}
        {...inputProps}
        value={value || value === 0 ? value : ''}
        onChange={onChangeOverride || _onChange}
        onBlur={_onBlur}
        onFocus={_onFocus}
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
