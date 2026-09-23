'use client'

import {
  useCallback,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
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
import { SelectedChips } from './selected-chips.js'
import { useCloseSnapshot } from './use-close-snapshot.js'
import { useComboboxItems } from './use-combobox-items.js'

const noLabel = () => ''

export interface CommonComboboxProps<
  Value,
  Multiple extends boolean | undefined = false,
> {
  id?: string
  placeholder?: string
  value?: NoInfer<Multiple extends true ? Value[] : Value | null>
  defaultValue?: NoInfer<Multiple extends true ? Value[] : Value>
  onValueChange?: NoInfer<
    Multiple extends true ? (value: Value[]) => void : (value: Value) => void
  >
  multiple?: Multiple & boolean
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
  'filter' | 'onInputValueChange' | 'onOpenChange' | 'onOpenChangeComplete'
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

export function Combobox<
  Value extends ComboboxPrimitiveValue,
  Multiple extends boolean | undefined = false,
>({
  id,
  options,
  placeholder,
  value,
  defaultValue,
  onValueChange,
  multiple,
  disabled,
  readOnly,
  clearable,
  onClear,
  statusMessage,
  loading = false,
  emptyMessage,
  inputProps,
  className,
  creatable,
  unknownValueLabel,
  filter,
  onInputValueChange,
  onOpenChange,
  onOpenChangeComplete,
}: ComboboxProps<Value, Multiple>) {
  const intl = useIntl()
  const chipsRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const { listQuery, instant, handleOpenChange } = useCloseSnapshot(
    query,
    onOpenChange,
  )
  const { flatItems, grouped, items } = useComboboxItems(
    options,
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

  const handleClearClick = useCallback(() => {
    onClear?.()
  }, [onClear])

  return (
    <BaseCombobox.Root<Value, Multiple, ComboboxOption<Value>>
      id={id}
      items={items}
      filter={filter}
      value={value as RootProps<Value, Multiple>['value']}
      defaultValue={defaultValue}
      onValueChange={handleRootValueChange}
      onInputValueChange={handleInputValueChange}
      onOpenChange={handleOpenChange}
      onOpenChangeComplete={onOpenChangeComplete}
      multiple={multiple as Multiple}
      disabled={disabled}
      readOnly={readOnly}
      itemToStringLabel={noLabel}
    >
      <Field className={className} ref={chipsRef}>
        {multiple ? (
          <BaseCombobox.Value>
            {(selected: Value[]) => (
              <Chips withChips={selected.length > 0}>
                <SelectedChips
                  selected={selected}
                  items={flatItems}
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
      <ComboboxPopup
        anchor={chipsRef}
        statusMessage={statusMessage}
        emptyMessage={emptyMessage}
        loading={loading}
        grouped={grouped}
        instant={instant}
      />
    </BaseCombobox.Root>
  )
}
