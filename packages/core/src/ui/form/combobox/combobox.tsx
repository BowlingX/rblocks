'use client'

import {
  useCallback,
  useMemo,
  useRef,
  type ComponentProps,
  type ReactNode,
} from 'react'

import { Combobox as BaseCombobox } from '@base-ui/react/combobox'
import { useIntl } from 'react-intl'

import { popupSurface } from '#ui/form/popup-surface.js'
import { usePortalContainer } from '#ui/theme'

import { messages } from './combobox.lang.js'
import { Chips, Clear, Field, Input, Trigger } from './field.js'
import { OptionItem } from './option-item.js'
import { Chip, ChipLabel, ChipRemove } from './parts.js'
import styles from './styles.module.css'

const isItemEqualToValue = <V,>(a: ComboboxOption<V>, b: ComboboxOption<V>) =>
  a.value === b.value

const itemToStringLabel = <V,>(item: ComboboxOption<V>) => item.label

export type ComboboxOption<Value = string> = {
  readonly value: Value
  readonly label: string
  readonly disabled?: boolean
}

export type ComboboxOptionGroup<Value = string> = {
  readonly groupLabel: string
  readonly options: readonly ComboboxOption<Value>[]
}

export type ComboboxOptions<Value = string> =
  | ComboboxOption<Value>
  | ComboboxOptionGroup<Value>

export type ExtractComboboxValue<T> =
  T extends ComboboxOption<infer V>
    ? V
    : T extends ComboboxOptionGroup<infer V>
      ? V
      : never

export interface CommonComboboxProps<
  Value,
  Multiple extends boolean | undefined = false,
> {
  id?: string
  placeholder?: string
  value?: Multiple extends true ? Value[] : Value | null
  defaultValue?: Multiple extends true ? Value[] : Value
  onValueChange?: Multiple extends true
    ? (value: Value[]) => void
    : (value: Value) => void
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

interface ComboboxProps<
  TOption extends ComboboxOptions<unknown>,
  Multiple extends boolean | undefined = false,
  Value = ExtractComboboxValue<TOption>,
> extends CommonComboboxProps<Value, Multiple> {
  options: readonly TOption[]
  /** Status message (e.g. loading indicator, search hint). Rendered via Combobox.Status. */
  statusMessage?: ReactNode
  /** Message shown when no options match. Defaults to the `noResults` UI string. Set to `null` to hide. */
  emptyMessage?: ReactNode
}

interface BaseUIGroup<V> {
  value: string
  items: ComboboxOption<V>[]
}

function isGroup<V>(opt: ComboboxOptions<V>): opt is ComboboxOptionGroup<V> {
  return 'groupLabel' in opt
}

function flattenOptions<V>(
  options: readonly ComboboxOptions<V>[],
): ComboboxOption<V>[] {
  const result: ComboboxOption<V>[] = []
  for (const opt of options) {
    if (isGroup(opt)) {
      result.push(...opt.options)
    } else {
      result.push(opt)
    }
  }
  return result
}

function toBaseUIGroups<V>(
  options: readonly ComboboxOptions<V>[],
): BaseUIGroup<V>[] {
  const result: BaseUIGroup<V>[] = []
  for (const opt of options) {
    if (isGroup(opt)) {
      result.push({ value: opt.groupLabel, items: [...opt.options] })
    } else {
      const last = result.at(-1)
      if (last && last.value === '') {
        last.items.push(opt)
      } else {
        result.push({ value: '', items: [opt] })
      }
    }
  }
  return result
}

function valuesToItems<V>(
  values: V[],
  flatItems: ComboboxOption<V>[],
): ComboboxOption<V>[] {
  return values
    .map((v) => flatItems.find((item) => item.value === v))
    .filter((item): item is ComboboxOption<V> => item != null)
}

export function Combobox<
  TOption extends ComboboxOptions<unknown>,
  Multiple extends boolean | undefined = false,
  Value extends ExtractComboboxValue<TOption> = ExtractComboboxValue<TOption>,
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
  emptyMessage,
  inputProps,
  className,
}: ComboboxProps<TOption, Multiple, Value>) {
  const intl = useIntl()
  const portalContainer = usePortalContainer()
  const resolvedEmptyMessage =
    emptyMessage === undefined
      ? intl.formatMessage(messages.noResults)
      : emptyMessage
  const chipsRef = useRef<HTMLDivElement>(null)

  const flatItems = useMemo(
    () => flattenOptions(options as readonly ComboboxOptions<Value>[]),
    [options],
  )

  const hasGroups = useMemo(
    () =>
      (options as readonly ComboboxOptions<Value>[]).some((o) => isGroup(o)),
    [options],
  )

  const groupedItems = useMemo(
    () =>
      hasGroups
        ? toBaseUIGroups(options as readonly ComboboxOptions<Value>[])
        : null,
    [options, hasGroups],
  )

  const rootValue = useMemo(() => {
    if (value === undefined) return
    if (value === null) return null
    if (multiple) {
      return valuesToItems(value as Value[], flatItems)
    }
    return flatItems.find((item) => item.value === value) ?? null
  }, [value, multiple, flatItems])

  const rootDefaultValue = useMemo(() => {
    if (defaultValue === undefined) return
    if (multiple) {
      return valuesToItems(defaultValue as Value[], flatItems)
    }
    return flatItems.find((item) => item.value === defaultValue) ?? undefined
  }, [defaultValue, multiple, flatItems])

  const handleRootValueChange = useCallback<
    NonNullable<
      ComponentProps<
        typeof BaseCombobox.Root<ComboboxOption<Value>, Multiple>
      >['onValueChange']
    >
  >(
    (newValue) => {
      if (!onValueChange) return
      const single = onValueChange as (value: Value) => void
      const multi = onValueChange as (value: Value[]) => void
      if (multiple) {
        multi((newValue as ComboboxOption<Value>[]).map((item) => item.value))
      } else if (newValue === null) {
        single(null as Value)
      } else {
        single((newValue as ComboboxOption<Value>).value)
      }
    },
    [onValueChange, multiple],
  )

  const handleClearClick = useCallback(() => {
    onClear?.()
  }, [onClear])

  return (
    <BaseCombobox.Root<ComboboxOption<Value>, Multiple>
      id={id}
      items={groupedItems ?? flatItems}
      value={
        rootValue as
          | (ComboboxOption<Value> & ComboboxOption<Value>[])
          | undefined
      }
      defaultValue={
        rootDefaultValue as
          | (ComboboxOption<Value> & ComboboxOption<Value>[])
          | undefined
      }
      onValueChange={handleRootValueChange}
      multiple={multiple as Multiple}
      disabled={disabled}
      readOnly={readOnly}
      isItemEqualToValue={isItemEqualToValue}
      itemToStringLabel={itemToStringLabel}
    >
      <Field className={className} ref={chipsRef}>
        {multiple ? (
          <Chips>
            <BaseCombobox.Value>
              {(selected: ComboboxOption<Value>[]) => (
                <>
                  {selected.map((opt) => (
                    <Chip key={String(opt.value)} aria-label={opt.label}>
                      <ChipLabel>{opt.label}</ChipLabel>
                      <ChipRemove
                        aria-label={intl.formatMessage(messages.remove)}
                      />
                    </Chip>
                  ))}
                  <Input
                    placeholder={selected.length > 0 ? undefined : placeholder}
                    {...inputProps}
                  />
                </>
              )}
            </BaseCombobox.Value>
          </Chips>
        ) : (
          <Input single placeholder={placeholder} {...inputProps} />
        )}
        {clearable && (
          <Clear
            label={intl.formatMessage(messages.clear)}
            onClick={handleClearClick}
          />
        )}
        <Trigger label={intl.formatMessage(messages.togglePopup)} />
      </Field>
      <BaseCombobox.Portal container={portalContainer}>
        <BaseCombobox.Positioner
          className={styles['positioner']}
          sideOffset={8}
          align="start"
          anchor={chipsRef}
        >
          <BaseCombobox.Popup
            className={popupSurface({ class: styles['popup'] })}
          >
            <BaseCombobox.Status className={styles['status']}>
              {statusMessage}
            </BaseCombobox.Status>
            {resolvedEmptyMessage !== null && !statusMessage && (
              <BaseCombobox.Empty className={styles['empty']}>
                {resolvedEmptyMessage}
              </BaseCombobox.Empty>
            )}
            <BaseCombobox.List
              className={styles['list']}
              aria-label={intl.formatMessage(messages.options)}
            >
              {hasGroups
                ? (group: BaseUIGroup<Value>) => (
                    <BaseCombobox.Group key={group.value} items={group.items}>
                      {group.value && (
                        <BaseCombobox.GroupLabel
                          className={styles['groupLabel']}
                        >
                          {group.value}
                        </BaseCombobox.GroupLabel>
                      )}
                      <BaseCombobox.Collection>
                        {(item: ComboboxOption<Value>) => (
                          <OptionItem item={item} key={String(item.value)} />
                        )}
                      </BaseCombobox.Collection>
                    </BaseCombobox.Group>
                  )
                : (item: ComboboxOption<Value>) => (
                    <OptionItem item={item} key={String(item.value)} />
                  )}
            </BaseCombobox.List>
          </BaseCombobox.Popup>
        </BaseCombobox.Positioner>
      </BaseCombobox.Portal>
    </BaseCombobox.Root>
  )
}
