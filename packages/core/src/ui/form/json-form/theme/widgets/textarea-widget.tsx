import { type ChangeEvent, type FocusEvent, useCallback, useMemo } from 'react'

import type {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  WidgetProps,
} from '@rjsf/utils'

import { CopyButton } from '#ui/copy-button'
import {
  resolveEmptyValue,
  type TextWidgetOptions,
} from '#ui/form/json-form/theme/widget-utils.js'
import { Textarea } from '#ui/form/textarea'

export function TextareaWidget<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  id,
  value,
  placeholder,
  disabled,
  readonly,
  options,
  onChange,
  onBlur,
  onFocus,
}: WidgetProps<T, S, F>) {
  const { mono, copy, emptyValue } = options as TextWidgetOptions
  const text = typeof value === 'string' ? value : ''
  const empty = useMemo(() => resolveEmptyValue(emptyValue), [emptyValue])
  const handleChange = useCallback(
    ({ target }: ChangeEvent<HTMLTextAreaElement>) =>
      onChange(target.value === '' ? empty : target.value),
    [onChange, empty],
  )
  const handleBlur = useCallback(
    ({ target }: FocusEvent<HTMLTextAreaElement>) => onBlur(id, target.value),
    [id, onBlur],
  )
  const handleFocus = useCallback(
    ({ target }: FocusEvent<HTMLTextAreaElement>) => onFocus(id, target.value),
    [id, onFocus],
  )
  return (
    <Textarea
      id={id}
      value={text}
      placeholder={placeholder}
      disabled={disabled}
      readOnly={readonly}
      mono={mono}
      endAction={copy ? <CopyButton value={text} /> : undefined}
      onChange={handleChange}
      onBlur={handleBlur}
      onFocus={handleFocus}
    />
  )
}
