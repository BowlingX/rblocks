import { useMemo } from 'react'

import {
  type FormContextType,
  type RJSFSchema,
  type StrictRJSFSchema,
  type WidgetProps,
  enumOptionsValueForIndex,
} from '@rjsf/utils'

import {
  useEnumSelectionWidget,
  useWidgetFocusHandlers,
} from '#ui/form/json-form/theme/widget-hooks.js'
import { Select } from '#ui/form/select'

import type { FormContextType as WidgetContext } from '../templates/form-context.js'

const POSITIONERS = {
  fixed: { positionMethod: 'fixed' as const },
  absolute: { positionMethod: 'absolute' as const },
}

function useSelectTriggerProps<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
>(
  { id, value, autofocus, onFocus, onBlur, options }: WidgetProps<T, S, F>,
  emptyValue: unknown,
  selectedIndex: string | string[] | null,
) {
  const focusValue = useMemo(
    () => enumOptionsValueForIndex<S>(value, options.enumOptions, emptyValue),
    [value, options.enumOptions, emptyValue],
  )
  const { handleFocus, handleBlur } = useWidgetFocusHandlers(
    id,
    focusValue,
    onFocus,
    onBlur,
  )

  return useMemo(
    () => ({
      id,
      onFocus: handleFocus,
      onBlur: handleBlur,
      autoFocus: autofocus,
      'data-value': selectedIndex === null ? undefined : String(selectedIndex),
    }),
    [handleFocus, handleBlur, autofocus, id, selectedIndex],
  )
}

/** The `SelectWidget` is a widget for rendering dropdowns.
 *  It is typically used with string properties constrained with enum options.
 *
 * @param props - The `WidgetProps` for this component
 */
export function SelectWidget<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: WidgetProps<T, S, F>) {
  const {
    options,
    disabled,
    readonly,
    value,
    multiple,
    onChange,
    defaultValue,
    placeholder,
  } = props
  const { enumOptions, enumDisabled, placeholder: optionsPlaceholder } = options
  const context: WidgetContext = props.registry.formContext

  const {
    emptyValue,
    clearable,
    handleClear,
    items,
    handleValueChange,
    singleSelectedIndex,
    multipleValue,
  } = useEnumSelectionWidget<S>({
    enumOptions,
    enumDisabled,
    options,
    value,
    defaultValue,
    multiple,
    onChange,
  })
  const triggerProps = useSelectTriggerProps(
    props,
    emptyValue,
    singleSelectedIndex,
  )

  return (
    <Select
      multiple={multiple}
      options={items}
      value={multiple ? multipleValue : singleSelectedIndex}
      onValueChange={handleValueChange}
      disabled={disabled || readonly}
      clearable={clearable}
      onClear={handleClear}
      placeholder={placeholder ?? (optionsPlaceholder as string)}
      triggerProps={triggerProps}
      modal={context.selectModal}
      positionerProps={
        context.selectPositionMethod
          ? POSITIONERS[context.selectPositionMethod]
          : undefined
      }
    />
  )
}
