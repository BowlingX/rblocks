import type * as React from 'react'
import {
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
  useCallback,
} from 'react'

import { Select as BaseSelect } from '@base-ui/react/select'
import { cx } from 'cva'
import { Check, ChevronDown, ChevronUp, X } from 'lucide-react'
import { useIntl } from 'react-intl'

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
} from '#ui/form/options.js'
import {
  popupList,
  popupPositioner,
  popupSurface,
} from '#ui/form/popup-surface.js'
import { IconButton } from '#ui/icon-button'
import { menuItemHighlight } from '#ui/shared/menu-item-highlight.js'
import { usePortalContainer } from '#ui/theme'

import { messages } from './select.lang.js'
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
    value={option.value || EMPTY_STR_VALUE}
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

const stopPointerDown: NonNullable<
  ComponentProps<typeof IconButton>['onPointerDown']
> = (e) => e.stopPropagation()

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
  readOnly,
  clearable,
  onClear,
  ...rest
}: Props<TOption, Multiple, Value>) {
  const intl = useIntl()
  const portalContainer = usePortalContainer()

  const hasValue = multiple
    ? Array.isArray(value) && value.length > 0
    : value !== null && value !== undefined && value !== EMPTY_STR_VALUE
  const showClear = clearable && hasValue

  const handleClear = useCallback(
    (e: MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      onClear?.()
    },
    [onClear],
  )

  const valueRenderer = useCallback(
    (val: Value) => {
      if (multiple) {
        if ((val as Value[])?.length === 0) {
          return <span className={fieldPlaceholderClass}>{placeholder}</span>
        }
        const selectedOptions = findOptionsByValues(
          (val || defaultValue) as Value[],
          options as readonly Options<Value>[],
        )
        return selectedOptions.map((option) => option.label).join(', ')
      }

      const label = findOptionByValue(
        (val || defaultValue || null) as Value,
        options as readonly Options<Value>[],
      )?.label
      return val === EMPTY_STR_VALUE ? (
        <span className={fieldPlaceholderClass}>{label || placeholder}</span>
      ) : (
        label
      )
    },
    [multiple, defaultValue, options, placeholder],
  )

  return (
    <BaseSelect.Root<Value, Multiple>
      value={
        value === null
          ? ((multiple ? emptyMultipleValue : EMPTY_STR_VALUE) as Value &
              Value[])
          : (value as Value & Value[])
      }
      defaultValue={
        (defaultValue ??
          (multiple ? emptyMultipleValue : EMPTY_STR_VALUE)) as Value & Value[]
      }
      multiple={multiple}
      readOnly={readOnly}
      {...rest}
    >
      <div
        className={fieldRoot({
          class: cx(triggerWrapperClassName, showClear && styles['hasClear']),
        })}
      >
        <BaseSelect.Trigger
          className={fieldText({ class: styles['trigger'] })}
          {...triggerProps}
        >
          <BaseSelect.Value className={fieldValueTextClass}>
            {valueRenderer}
          </BaseSelect.Value>
        </BaseSelect.Trigger>
        {showClear && (
          <IconButton
            className={fieldClear({ errorOffset: true })}
            aria-label={intl.formatMessage(messages.clear)}
            tabIndex={-1}
            variant="muted"
            size="sm"
            onClick={handleClear}
            onPointerDown={stopPointerDown}
          >
            <X />
          </IconButton>
        )}
        <BaseSelect.Icon className={styles['triggerIcon']}>
          <ChevronDown className={fieldIcon()} />
        </BaseSelect.Icon>
      </div>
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
              {(options as readonly Options<Value>[]).map((option) => {
                if ('groupLabel' in option) {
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
                return <OptionItem option={option} key={String(option.value)} />
              })}
            </BaseSelect.List>
            <BaseSelect.ScrollDownArrow
              className={cx(styles['scrollArrow'], styles['scrollDownArrow'])}
            >
              <ChevronDown className={listboxIcon()} />
            </BaseSelect.ScrollDownArrow>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  )
}
