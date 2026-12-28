import type * as React from 'react'
import { type ComponentProps, type ReactNode, useCallback } from 'react'

import { Select as BaseSelect } from '@base-ui/react/select'
import { cx } from 'cva'
import { Check, ChevronDown, ChevronUp } from 'lucide-react'

import { FieldClearButton } from '#ui/form/field-clear-button.jsx'
import { fieldText } from '#ui/form/field-surface.js'
import {
  fieldClear,
  fieldIcon,
  fieldPlaceholderClass,
  fieldRoot,
  fieldValueTextClass,
} from '#ui/form/field-trigger.js'
import {
  listboxDescription,
  listboxGroupLabel,
  listboxIcon,
  listboxItem,
} from '#ui/form/listbox-item.js'
import {
  type ExtractOptionValue,
  type Option,
  type OptionGroup,
  type Options,
  findOptionByValue,
  findOptionsByValues,
  isOptionGroup,
} from '#ui/form/options.js'
import {
  popupList,
  popupPositioner,
  popupSurface,
} from '#ui/form/popup-surface.js'
import { menuItemHighlight } from '#ui/shared/menu-item-highlight.js'
import { usePortalContainer } from '#ui/theme'

import styles from './styles.module.css'

export type SelectOption<Value> = Option<Value, ReactNode>

export type SelectOptionGroup<Value> = OptionGroup<Value, ReactNode>

export type SelectOptions<Value> = Options<Value, ReactNode>

export type ExtractSelectValue<T> = ExtractOptionValue<T>

interface Props<
  TOption extends SelectOptions<unknown>,
  Multiple extends boolean | undefined = false,
  Value = ExtractSelectValue<TOption>,
> extends Omit<
  React.ComponentProps<typeof BaseSelect.Root<Value, Multiple>>,
  'value' | 'defaultValue'
> {
  placeholder?: string
  options: readonly TOption[]
  triggerProps?: ComponentProps<typeof BaseSelect.Trigger>
  /** Extra class on the trigger wrapper (composes with the default styling). */
  triggerWrapperClassName?: string
  value?: Multiple extends true ? readonly Value[] : Value | null
  defaultValue?: Multiple extends true ? readonly Value[] : Value
  readOnly?: boolean
  /** Show a clear button when the select has a value */
  clearable?: boolean
  /** Callback when clear button is clicked */
  onClear?: () => void
  /** Overrides where the popup portals; defaults to the theme container. */
  portalProps?: ComponentProps<typeof BaseSelect.Portal>
  /** Pass-through props for the popup positioner (`positionMethod`, `side`, …). */
  positionerProps?: ComponentProps<typeof BaseSelect.Positioner>
}

type OptionItemProps<Value> = ComponentProps<typeof BaseSelect.Item> & {
  option: SelectOption<Value>
}

const EMPTY_STR_VALUE = ''

const OptionItem = <Value,>({ option, ...rest }: OptionItemProps<Value>) => (
  <BaseSelect.Item
    className={cx(
      menuItemHighlight(),
      listboxItem(),
      option.value === null && styles['emptyOption'],
    )}
    value={option.value ?? EMPTY_STR_VALUE}
    disabled={option.disabled}
    {...rest}
  >
    <BaseSelect.ItemIndicator className={styles['itemIndicator']}>
      <Check className={listboxIcon()} />
    </BaseSelect.ItemIndicator>
    <BaseSelect.ItemText className={styles['itemText']}>
      {option.label}
    </BaseSelect.ItemText>
    {option.description != null && (
      <span className={listboxDescription()}>{option.description}</span>
    )}
  </BaseSelect.Item>
)

const emptyMultipleValue = [] as const

interface ValueLabelContext<Value> {
  options: readonly Options<Value>[]
  defaultValue: unknown
  placeholder: string | undefined
}

function multipleValueLabel<Value>(
  val: Value[] | undefined,
  { options, defaultValue, placeholder }: ValueLabelContext<Value>,
) {
  if (val?.length === 0) {
    return <span className={fieldPlaceholderClass}>{placeholder}</span>
  }
  return findOptionsByValues((val || defaultValue) as Value[], options)
    .map((option) => option.label)
    .join(', ')
}

function selectedLabel<Value>(
  val: Value,
  { options, defaultValue }: ValueLabelContext<Value>,
) {
  const resolved = isFilledValue(val) ? val : (defaultValue ?? null)
  return findOptionByValue(resolved as Value, options)?.label
}

function singleValueLabel<Value>(
  val: Value,
  context: ValueLabelContext<Value>,
) {
  const label = selectedLabel(val, context)
  if (val !== EMPTY_STR_VALUE) return label
  return (
    <span className={fieldPlaceholderClass}>
      {label || context.placeholder}
    </span>
  )
}

function isFilledValue(value: unknown) {
  return value != null && value !== EMPTY_STR_VALUE
}

function hasSelectValue(value: unknown, multiple: boolean | undefined) {
  return multiple
    ? Array.isArray(value) && value.length > 0
    : isFilledValue(value)
}

interface SelectTriggerProps {
  wrapperClassName: string | undefined
  triggerProps: ComponentProps<typeof BaseSelect.Trigger> | undefined
  showClear: boolean | undefined
  onClear: (() => void) | undefined
  children: ComponentProps<typeof BaseSelect.Value>['children']
}

function SelectTrigger({
  wrapperClassName,
  triggerProps,
  showClear,
  onClear,
  children,
}: SelectTriggerProps) {
  return (
    <div
      className={fieldRoot({
        class: cx(wrapperClassName, showClear && styles['hasClear']),
      })}
    >
      <BaseSelect.Trigger
        className={fieldText({ class: styles['trigger'] })}
        {...triggerProps}
      >
        <BaseSelect.Value className={fieldValueTextClass}>
          {children}
        </BaseSelect.Value>
      </BaseSelect.Trigger>
      {showClear && (
        <FieldClearButton
          className={fieldClear({ errorOffset: true })}
          onClear={onClear}
        />
      )}
      <BaseSelect.Icon className={styles['triggerIcon']}>
        <ChevronDown className={fieldIcon()} />
      </BaseSelect.Icon>
    </div>
  )
}

function renderOption<Value>(option: Options<Value>) {
  if (!isOptionGroup(option)) {
    return <OptionItem option={option} key={String(option.value)} />
  }
  return (
    <BaseSelect.Group key={option.groupLabel}>
      <BaseSelect.GroupLabel className={listboxGroupLabel()}>
        {option.groupLabel}
      </BaseSelect.GroupLabel>
      {option.options.map((opt) => (
        <OptionItem option={opt} key={String(opt.value)} />
      ))}
    </BaseSelect.Group>
  )
}

interface SelectPopupProps<Value> {
  options: readonly Options<Value>[]
  portalProps?: ComponentProps<typeof BaseSelect.Portal>
  positionerProps?: ComponentProps<typeof BaseSelect.Positioner>
}

/** The list of a `Select`, for a `BaseSelect.Root` with a trigger of its own. */
export function SelectPopup<Value>({
  options,
  portalProps,
  positionerProps,
}: SelectPopupProps<Value>) {
  const portalContainer = usePortalContainer()
  return (
    <BaseSelect.Portal container={portalContainer} {...portalProps}>
      <BaseSelect.Positioner
        alignItemWithTrigger={false}
        sideOffset={8}
        {...positionerProps}
        className={cx(popupPositioner(), positionerProps?.className)}
      >
        <BaseSelect.Popup
          className={popupSurface({ list: true, class: styles['popup'] })}
        >
          <BaseSelect.ScrollUpArrow
            className={cx(styles['scrollArrow'], styles['scrollUpArrow'])}
          >
            <ChevronUp className={listboxIcon()} />
          </BaseSelect.ScrollUpArrow>
          <BaseSelect.List className={popupList({ class: styles['list'] })}>
            {options.map((option) => renderOption(option))}
          </BaseSelect.List>
          <BaseSelect.ScrollDownArrow
            className={cx(styles['scrollArrow'], styles['scrollDownArrow'])}
          >
            <ChevronDown className={listboxIcon()} />
          </BaseSelect.ScrollDownArrow>
        </BaseSelect.Popup>
      </BaseSelect.Positioner>
    </BaseSelect.Portal>
  )
}

export function Select<
  TOption extends SelectOptions<unknown>,
  Multiple extends boolean | undefined = false,
  Value extends ExtractSelectValue<TOption> = ExtractSelectValue<TOption>,
>({
  options,
  placeholder,
  value,
  defaultValue,
  triggerProps,
  portalProps,
  positionerProps,
  triggerWrapperClassName,
  multiple,
  clearable,
  onClear,
  ...rest
}: Props<TOption, Multiple, Value>) {
  const valueOptions = options as readonly Options<Value>[]
  const showClear = clearable && hasSelectValue(value, multiple)
  const valueRenderer = useCallback(
    (val: Value) => {
      const context = { options: valueOptions, defaultValue, placeholder }
      return multiple
        ? multipleValueLabel(val as Value[], context)
        : singleValueLabel(val, context)
    },
    [multiple, defaultValue, valueOptions, placeholder],
  )
  const emptyValue = (
    multiple ? emptyMultipleValue : EMPTY_STR_VALUE
  ) as Value & Value[]

  return (
    <BaseSelect.Root<Value, Multiple>
      value={value === null ? emptyValue : (value as Value & Value[])}
      defaultValue={(defaultValue ?? emptyValue) as Value & Value[]}
      multiple={multiple}
      {...rest}
    >
      <SelectTrigger
        wrapperClassName={triggerWrapperClassName}
        triggerProps={triggerProps}
        showClear={showClear}
        onClear={onClear}
      >
        {valueRenderer}
      </SelectTrigger>
      <SelectPopup
        options={valueOptions}
        portalProps={portalProps}
        positionerProps={positionerProps}
      />
    </BaseSelect.Root>
  )
}
