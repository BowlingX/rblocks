import {
  BaseInputTemplateProps,
  examplesId,
  FormContextType,
  getInputProps,
  InputPropsType,
  RJSFSchema,
  StrictRJSFSchema,
} from '@rjsf/utils'
import { ChangeEvent, FocusEvent, useCallback } from 'react'
import Input from '@/lib/components/ui/form/input/input'
import NumberField from '@/lib/components/ui/form/number-field'

/** The `BaseInputTemplate` is the template to use to render the basic `<input>` component for the `core` theme.
 * It is used as the template for rendering many of the <input> based widgets that differ by `type` and callbacks only.
 * It can be customized/overridden for other themes or individual implementations as needed.
 *
 * @param props - The `WidgetProps` for this template
 */
export default function BaseInputTemplate<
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

  const _onChange = ({ target: { value } }: ChangeEvent<HTMLInputElement>) =>
    onChange(value === '' ? options.emptyValue : value)
  const _onBlur = ({ target }: FocusEvent<HTMLInputElement>) =>
    onBlur(id, target && target.value)
  const _onFocus = ({ target }: FocusEvent<HTMLInputElement>) =>
    onFocus(id, target && target.value)

  // Handlers for NumberField
  const handleNumberChange = useCallback(
    (newValue: number | null) => {
      onChange(newValue === null ? options.emptyValue : newValue)
    },
    [onChange, options.emptyValue],
  )

  const handleNumberBlur = useCallback(() => {
    onBlur(id, value)
  }, [id, onBlur, value])

  const handleNumberFocus = useCallback(() => {
    onFocus(id, value)
  }, [id, onFocus, value])

  if (inputProps.type === 'number') {
    return (
      <div className="p-0.5">
        <NumberField
          id={id}
          placeholder={placeholder}
          disabled={disabled}
          readOnly={readonly}
          value={value as number | null}
          onValueChange={handleNumberChange}
          onBlur={handleNumberBlur}
          onFocus={handleNumberFocus}
          min={schema.minimum}
          max={schema.maximum}
          step={
            typeof inputProps.step === 'number' ? inputProps.step : undefined
          }
        />
        {children}
      </div>
    )
  }

  return (
    <div className="p-0.5">
      <Input
        id={id}
        name={id}
        placeholder={placeholder}
        autoFocus={autofocus}
        required={required}
        disabled={disabled}
        readOnly={readonly}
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
              return <option key={example} value={example} />
            })}
        </datalist>
      ) : null}
    </div>
  )
}
