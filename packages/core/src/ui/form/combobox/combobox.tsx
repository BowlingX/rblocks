'use client'

import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react'

import {
  Combobox as BaseCombobox,
  type ComboboxRootChangeEventDetails,
} from '@base-ui/react/combobox'
import { cx } from 'cva'
import { Plus } from 'lucide-react'
import { useIntl } from 'react-intl'

import { fieldIcon } from '#ui/form/field-trigger.js'
import {
  listboxGroupLabel,
  listboxIcon,
  listboxItem,
} from '#ui/form/listbox-item.js'
import {
  type ExtractOptionValue,
  type Option,
  type OptionGroup,
  type Options,
  flattenOptions,
  isOptionGroup,
} from '#ui/form/options.js'
import {
  popupList,
  popupPositioner,
  popupSurface,
} from '#ui/form/popup-surface.js'
import { menuItemHighlight } from '#ui/shared/menu-item-highlight.js'
import { LoadingChevron } from '#ui/spinner'
import { usePortalContainer } from '#ui/theme'

import { messages } from './combobox.lang.js'
import { Chips, Clear, Field, Input, Trigger } from './field.js'
import { OptionItem } from './option-item.js'
import {
  type BaseUIGroup,
  toBaseUIGroups,
  valuesToItems,
} from './option-utils.js'
import { Chip, ChipLabel, ChipRemove } from './parts.js'
import styles from './styles.module.css'

const isItemEqualToValue = <V,>(a: ComboboxOption<V>, b: ComboboxOption<V>) =>
  a.value === b.value

const itemToStringLabel = <V,>(item: ComboboxOption<V>) => item.label

interface CreatableEntry<Value> extends Option<Value, string> {
  creatable: true
}

function isCreatableEntry<Value>(
  item: ComboboxOption<Value>,
): item is CreatableEntry<Value> {
  return 'creatable' in item && item.creatable === true
}

export type ComboboxOption<Value = string> = Option<Value, string>

export type ComboboxOptionGroup<Value = string> = OptionGroup<Value, string>

export type ComboboxOptions<Value = string> = Options<Value, string>

export type ExtractComboboxValue<T> = ExtractOptionValue<T>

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

type RootPassThroughProps<Value, Multiple extends boolean | undefined> = Pick<
  ComponentProps<typeof BaseCombobox.Root<ComboboxOption<Value>, Multiple>>,
  'filter' | 'onInputValueChange' | 'onOpenChange' | 'onOpenChangeComplete'
>

interface ComboboxProps<
  TOption extends ComboboxOptions<unknown>,
  Multiple extends boolean | undefined = false,
  Value = ExtractComboboxValue<TOption>,
>
  extends
    CommonComboboxProps<Value, Multiple>,
    RootPassThroughProps<Value, Multiple> {
  options: readonly TOption[]
  /** Status message (e.g. a search hint). Rendered via Combobox.Status. */
  statusMessage?: ReactNode
  /** Options are being refreshed: the trigger chevron turns into a spinner and the current items stay in place, muted. */
  loading?: boolean
  /** Message shown when no options match. Defaults to the `noResults` UI string. Set to `null` to hide. */
  emptyMessage?: ReactNode
  /** Offers an "Add …" entry for input that matches no option, committing the typed text as a new value. String values only; ignores option groups. */
  creatable?: [Value] extends [string] ? boolean : never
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
  loading = false,
  emptyMessage,
  inputProps,
  className,
  creatable,
  filter,
  onInputValueChange,
  onOpenChange,
  onOpenChangeComplete,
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

  const [query, setQuery] = useState('')
  const { contains } = BaseCombobox.useFilter()

  const creatableItems = useMemo(() => {
    if (!creatable) return null
    const trimmed = query.trim()
    const visible = trimmed
      ? flatItems.filter((item) => contains(item.label, trimmed))
      : [...flatItems]
    const lowered = trimmed.toLowerCase()
    const hasExact = flatItems.some(
      (item) => item.label.toLowerCase() === lowered,
    )
    if (trimmed && !hasExact) {
      const entry: CreatableEntry<Value> = {
        value: trimmed as Value,
        label: trimmed,
        creatable: true,
      }
      visible.push(entry)
    }
    return visible
  }, [creatable, query, flatItems, contains])

  const handleInputValueChange = useCallback(
    (nextValue: string, details: ComboboxRootChangeEventDetails) => {
      if (creatable) setQuery(nextValue)
      onInputValueChange?.(nextValue, details)
    },
    [creatable, onInputValueChange],
  )

  const creatableRootProps = creatable
    ? ({ inputValue: query } as const)
    : undefined

  const hasGroups = useMemo(
    () =>
      (options as readonly ComboboxOptions<Value>[]).some((o) =>
        isOptionGroup(o),
      ),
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
      items={creatableItems ?? groupedItems ?? flatItems}
      filter={creatable ? null : filter}
      {...creatableRootProps}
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
      onInputValueChange={handleInputValueChange}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={onOpenChangeComplete}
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
        <Trigger label={intl.formatMessage(messages.togglePopup)}>
          <LoadingChevron loading={loading} className={fieldIcon()} />
        </Trigger>
      </Field>
      <BaseCombobox.Portal container={portalContainer}>
        <BaseCombobox.Positioner
          className={popupPositioner()}
          sideOffset={8}
          align="start"
          anchor={chipsRef}
        >
          <BaseCombobox.Popup
            className={popupSurface({ list: true, class: styles['popup'] })}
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
              className={popupList({ class: styles['list'] })}
              aria-label={intl.formatMessage(messages.options)}
              aria-busy={loading || undefined}
              data-loading={loading || undefined}
            >
              {!creatableItems && hasGroups
                ? (group: BaseUIGroup<Value>) => (
                    <BaseCombobox.Group key={group.value} items={group.items}>
                      {group.value && (
                        <BaseCombobox.GroupLabel
                          className={listboxGroupLabel()}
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
                : (item: ComboboxOption<Value>) =>
                    isCreatableEntry(item) ? (
                      <BaseCombobox.Item
                        key={`create:${String(item.value)}`}
                        className={cx(
                          menuItemHighlight(),
                          listboxItem(),
                          styles['itemWithStartContent'],
                        )}
                        value={item}
                      >
                        <Plus className={listboxIcon()} />
                        <span className={styles['itemText']}>
                          {intl.formatMessage(messages.createOption, {
                            value: item.label,
                          })}
                        </span>
                      </BaseCombobox.Item>
                    ) : (
                      <OptionItem item={item} key={String(item.value)} />
                    )}
            </BaseCombobox.List>
          </BaseCombobox.Popup>
        </BaseCombobox.Positioner>
      </BaseCombobox.Portal>
    </BaseCombobox.Root>
  )
}
