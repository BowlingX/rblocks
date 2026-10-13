'use client'

import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type Ref,
} from 'react'

import {
  Combobox as BaseCombobox,
  type ComboboxPrimitiveValue,
  type ComboboxRootChangeEventDetails,
} from '@base-ui/react/combobox'
import { useIntl } from 'react-intl'

import { fieldIcon } from '#ui/form/field-trigger.js'
import { LoadingChevron } from '#ui/spinner'

import type { ComboboxOption, ComboboxOptions } from './types.js'

import { ComboboxPopup } from './combobox-popup.js'
import { messages } from './combobox.lang.js'
import { Chips, Clear, Field, Input, Trigger } from './field.js'
import { disableUnpicked } from './option-utils.js'
import { SelectedChips } from './selected-chips.js'
import { useCloseSnapshot } from './use-close-snapshot.js'
import { useComboboxItems } from './use-combobox-items.js'

const noLabel = () => ''

function useMaxItems<Value>(
  options: readonly ComboboxOptions<Value>[],
  value: Value | readonly Value[] | null | undefined,
  maxItems: number | undefined,
) {
  const picked = Array.isArray(value) ? (value as readonly Value[]) : null
  const full =
    maxItems !== undefined && picked !== null && picked.length >= maxItems
  return useMemo(
    () => (full ? disableUnpicked(options, new Set(picked)) : options),
    [full, options, picked],
  )
}

export interface CommonComboboxProps<
  Value,
  Multiple extends boolean | undefined = false,
> {
  id?: string
  placeholder?: string
  value?: NoInfer<Multiple extends true ? readonly Value[] : Value | null>
  defaultValue?: NoInfer<Multiple extends true ? readonly Value[] : Value>
  onValueChange?: NoInfer<
    Multiple extends true ? (value: Value[]) => void : (value: Value) => void
  >
  multiple?: Multiple & boolean
  /** With `multiple` and a controlled `value`, disables the other options once it holds this many. */
  maxItems?: number
  disabled?: boolean
  readOnly?: boolean
  /** Show a clear button when the combobox has a value */
  clearable?: boolean
  /** Callback when clear button is clicked */
  onClear?: () => void
  /** Props forwarded to the input element */
  inputProps?: ComponentProps<typeof BaseCombobox.Input>
  className?: string
}

type RootProps<
  Value extends ComboboxPrimitiveValue,
  Multiple extends boolean | undefined,
> = ComponentProps<
  typeof BaseCombobox.Root<Value, Multiple, ComboboxOption<Value>>
>

type RootPassThroughProps<
  Value extends ComboboxPrimitiveValue,
  Multiple extends boolean | undefined,
> = Pick<
  RootProps<Value, Multiple>,
  | 'filter'
  | 'defaultOpen'
  | 'onInputValueChange'
  | 'onOpenChange'
  | 'onOpenChangeComplete'
>

interface ComboboxProps<
  Value extends ComboboxPrimitiveValue,
  Multiple extends boolean | undefined = false,
>
  extends
    CommonComboboxProps<Value, Multiple>,
    RootPassThroughProps<Value, Multiple> {
  options: readonly ComboboxOptions<Value>[]
  /** Status message (e.g. a search hint). Rendered via Combobox.Status. */
  statusMessage?: ReactNode
  /** Options are being refreshed: the trigger chevron turns into a spinner and the current items stay in place, muted. */
  loading?: boolean
  /** Message shown when no options match. Defaults to the `noResults` UI string. Set to `null` to hide. */
  emptyMessage?: ReactNode
  /** Offers an "Add …" entry for input that matches no option, committing the typed text as a new value. String values only; ignores option groups. */
  creatable?: [Value] extends [string] ? boolean : never
  /** Chip label for a selected value that no option describes (yet). Defaults to the value itself. */
  unknownValueLabel?: string
}

type FieldPropKeys =
  | 'placeholder'
  | 'inputProps'
  | 'className'
  | 'clearable'
  | 'onClear'
  | 'unknownValueLabel'
  | 'statusMessage'
  | 'emptyMessage'
  | 'loading'

function useComboboxRoot<
  Value extends ComboboxPrimitiveValue,
  Multiple extends boolean | undefined,
>({
  options,
  value,
  onValueChange,
  multiple,
  maxItems,
  creatable,
  onInputValueChange,
  onOpenChange,
  ...rootProps
}: Omit<ComboboxProps<Value, Multiple>, FieldPropKeys>) {
  const [query, setQuery] = useState('')
  const { listQuery, instant, handleOpenChange } = useCloseSnapshot(
    query,
    onOpenChange,
  )
  const offered = useMaxItems<Value>(options, value, maxItems)
  const { flatItems, grouped, items } = useComboboxItems(
    offered,
    creatable,
    listQuery,
  )

  const handleInputValueChange = useCallback(
    (nextValue: string, details: ComboboxRootChangeEventDetails) => {
      if (creatable) setQuery(nextValue)
      onInputValueChange?.(nextValue, details)
    },
    [creatable, onInputValueChange],
  )

  const handleRootValueChange = useCallback(
    (next: unknown) => onValueChange?.(next as never),
    [onValueChange],
  )

  return {
    flatItems,
    grouped,
    instant,
    rootProps: {
      ...rootProps,
      items,
      value: value as RootProps<Value, Multiple>['value'],
      onValueChange: handleRootValueChange,
      onInputValueChange: handleInputValueChange,
      onOpenChange: handleOpenChange,
      multiple: multiple as Multiple,
      itemToStringLabel: noLabel,
    },
  }
}

interface ComboboxFieldProps<Value> extends Pick<
  CommonComboboxProps<Value>,
  'placeholder' | 'inputProps' | 'className' | 'clearable' | 'onClear'
> {
  fieldRef: Ref<HTMLDivElement>
  multiple: boolean | undefined
  items: readonly ComboboxOption<Value>[]
  unknownValueLabel: string | undefined
  loading: boolean
}

function ComboboxField<Value>({
  fieldRef,
  className,
  multiple,
  items,
  unknownValueLabel,
  placeholder,
  inputProps,
  clearable,
  onClear,
  loading,
}: ComboboxFieldProps<Value>) {
  const intl = useIntl()
  const handleClearClick = useCallback(() => {
    onClear?.()
  }, [onClear])

  return (
    <Field className={className} ref={fieldRef}>
      {multiple ? (
        <BaseCombobox.Value>
          {(selected: Value[]) => (
            <Chips withChips={selected.length > 0}>
              <SelectedChips
                selected={selected}
                items={items}
                unknownValueLabel={unknownValueLabel}
                placeholder={placeholder}
                inputProps={inputProps}
              />
            </Chips>
          )}
        </BaseCombobox.Value>
      ) : (
        <Input single placeholder={placeholder} {...inputProps} />
      )}
      {clearable && (
        <Clear
          label={intl.formatMessage(messages.clear)}
          onClick={handleClearClick}
        />
      )}
      <Trigger label={intl.formatMessage(messages.togglePopup)}>
        <LoadingChevron loading={loading} className={fieldIcon()} />
      </Trigger>
    </Field>
  )
}

export function Combobox<
  Value extends ComboboxPrimitiveValue,
  Multiple extends boolean | undefined = false,
>({
  placeholder,
  inputProps,
  className,
  clearable,
  onClear,
  unknownValueLabel,
  statusMessage,
  emptyMessage,
  loading = false,
  ...props
}: ComboboxProps<Value, Multiple>) {
  const fieldRef = useRef<HTMLDivElement>(null)
  const { rootProps, flatItems, grouped, instant } = useComboboxRoot(props)

  return (
    <BaseCombobox.Root<Value, Multiple, ComboboxOption<Value>> {...rootProps}>
      <ComboboxField
        fieldRef={fieldRef}
        className={className}
        multiple={props.multiple}
        items={flatItems}
        unknownValueLabel={unknownValueLabel}
        placeholder={placeholder}
        inputProps={inputProps}
        clearable={clearable}
        onClear={onClear}
        loading={loading}
      />
      <ComboboxPopup
        anchor={fieldRef}
        statusMessage={statusMessage}
        emptyMessage={emptyMessage}
        loading={loading}
        grouped={grouped}
        instant={instant}
      />
    </BaseCombobox.Root>
  )
}
