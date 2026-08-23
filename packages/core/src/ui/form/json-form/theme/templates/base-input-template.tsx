import { type ChangeEvent, type FocusEvent, useCallback, useMemo } from 'react'

import {
  type BaseInputTemplateProps,
  type FormContextType,
  type InputPropsType,
  type RJSFSchema,
  type StrictRJSFSchema,
  examplesId,
  getInputProps,
} from '@rjsf/utils'

import { Input } from '#ui/form/input'
import { resolveEmptyValue } from '#ui/form/json-form/theme/widget-utils.js'
import { NumberField } from '#ui/form/number-field'

/** The `BaseInputTemplate` is the template to use to render the basic `<input>` component for the `core` theme.
 * It is used as the template for rendering many of the <input> based widgets that differ by `type` and callbacks only.
 * It can be customized/overridden for other themes or individual implementations as needed.
 *
 * @param props - The `WidgetProps` for this template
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

  if (inputProps.type === 'number') {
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

  return (
    <>
      <Input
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
        {...inputProps}
        value={value || value === 0 ? value : ''}
        onChange={onChangeOverride || _onChange}
        onBlur={_onBlur}
        onFocus={_onFocus}
      />
      {children}
      {Array.isArray(schema.examples) ? (
        <datalist id={examplesId(id)}>
          {(schema.examples as string[])
            .concat(
              schema.default && !schema.examples.includes(schema.default)
                ? ([schema.default] as string[])
                : [],
            )
            .map((example) => {
              return (
                <option key={example} value={example}>
                  {example}
                </option>
              )
            })}
        </datalist>
      ) : null}
    </>
  )
}
