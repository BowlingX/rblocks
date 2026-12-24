import { useMemo } from 'react'

import type {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  WidgetProps,
} from '@rjsf/utils'

import { Field } from '#ui/form/field'
import { useFieldHeader } from '#ui/form/json-form/theme/field-header-context.jsx'
import {
  useEnumSelectionWidget,
  useWidgetFocusHandlers,
} from '#ui/form/json-form/theme/widget-hooks.js'
import {
  FIELD_ITEM_LABEL_ELEMENT,
  RadioSegmentButtons,
} from '#ui/form/radio-segment-buttons'

/**
 * RadioWidget using RadioSegmentButtons for a segmented control appearance.
 * Used for enum fields with a small number of options.
 */
export function RadioWidget<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  id,
  value,
  options,
  onChange,
  onFocus,
  onBlur,
  disabled,
  readonly,
  label,
  schema,
  name,
}: WidgetProps<T, S, F>) {
  const { items, handleValueChange, singleSelectedIndex } =
    useEnumSelectionWidget<S>({
      enumOptions: options.enumOptions,
      enumDisabled: options.enumDisabled,
      options,
      value,
      multiple: false,
      indexNullOption: true,
      onChange,
    })
  const { handleFocus, handleBlur } = useWidgetFocusHandlers(
    id,
    value,
    onFocus,
    onBlur,
  )
  const labelProps = useMemo(() => ({ id, htmlFor: undefined }), [id])
  const {
    rawErrors,
    info,
    onBlur: onLeave,
    suffix,
    labelPosition,
  } = useFieldHeader()

  return (
    <Field
      helperText={schema.description}
      labelProps={labelProps}
      error={rawErrors[0] ?? null}
      info={info}
      label={label}
      name={name}
      suffix={suffix}
      labelPosition={labelPosition}
      onBlur={onLeave}
    >
      <RadioSegmentButtons
        renderLabelElement={FIELD_ITEM_LABEL_ELEMENT}
        options={items}
        value={singleSelectedIndex}
        onValueChange={handleValueChange}
        disabled={disabled || readonly}
        onFocus={handleFocus}
        onBlur={handleBlur}
      />
    </Field>
  )
}
