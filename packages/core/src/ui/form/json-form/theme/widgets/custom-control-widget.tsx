import { useCallback } from 'react'

import type {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  WidgetProps,
} from '@rjsf/utils'

import { useCustomControlContext } from '#ui/form/json-form/theme/custom-control-context.jsx'
import { useLookup } from '#ui/form/json-form/theme/lookup-context.jsx'

export function CustomControlWidget<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  id,
  value,
  onChange,
  onBlur,
  onFocus,
  disabled,
  readonly,
  placeholder,
  options,
}: WidgetProps<T, S, F>) {
  const registry = useCustomControlContext()

  const controlName = options['controlName'] as string
  const controlOptions = options['controlOptions'] as
    | Record<string, unknown>
    | undefined

  const Control = registry?.[controlName]
  const lookup = useLookup(options)

  const handleFocus = useCallback(() => {
    onFocus(id, value)
  }, [onFocus, id, value])

  const handleBlur = useCallback(() => {
    onBlur(id, value)
  }, [onBlur, id, value])

  if (!Control) {
    return null
  }

  return (
    <Control
      value={value}
      onChange={onChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      id={id}
      disabled={disabled}
      readOnly={readonly}
      placeholder={placeholder}
      options={controlOptions}
      lookup={lookup}
    />
  )
}
