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

import { IconButton } from '#ui/icon-button'
import { usePortalContainer } from '#ui/theme'

import { messages } from './select.lang.js'
import styles from './styles.module.css'

export type SelectOption<Value> = {
  readonly value: Value
  readonly label: ReactNode
}

export type SelectOptionGroup<Value> = {
  readonly groupLabel: string
  readonly options: readonly SelectOption<Value>[]
}

export type SelectOptions<Value> =
  | SelectOption<Value>
  | SelectOptionGroup<Value>

export type ExtractSelectValue<T> =
  T extends SelectOption<infer V>
    ? V
    : T extends SelectOptionGroup<infer V>
      ? V
      : never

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
  value?: Multiple extends true ? Value[] : Value | null
  defaultValue?: Multiple extends true ? Value[] : Value
  readOnly?: boolean
  /** Show a clear button when the select has a value */
  clearable?: boolean
  /** Callback when clear button is clicked */
  onClear?: () => void
}

type OptionItemProps<Value> = ComponentProps<typeof BaseSelect.Item> & {
  option: SelectOption<Value>
}

const EMPTY_STR_VALUE = ''

const OptionItem = <Value,>({ option, ...rest }: OptionItemProps<Value>) => (
  <BaseSelect.Item
    className={styles['item']}
    value={option.value || EMPTY_STR_VALUE}
    {...(option.value === null
      ? {
          'data-is-empty-option': true,
        }
      : {})}
    {...rest}
  >
    <BaseSelect.ItemIndicator className={styles['itemIndicator']}>
      <Check className={styles['iconSmall']} />
    </BaseSelect.ItemIndicator>
    <BaseSelect.ItemText className={styles['itemText']}>
      {option.label}
    </BaseSelect.ItemText>
  </BaseSelect.Item>
)

function flattenSelectOptions<T>(
  options: readonly SelectOptions<T>[],
): SelectOption<T>[] {
  const result: SelectOption<T>[] = []
  for (const opt of options) {
    if ('groupLabel' in opt) {
      result.push(...opt.options)
    } else {
      result.push(opt)
    }
  }
  return result
}

const getSelectedOption = <T,>(
  value: T | undefined | null,
  options: readonly SelectOptions<T>[],
): SelectOption<T> | undefined => {
  if (value === undefined) {
    return undefined
  }
  return flattenSelectOptions(options).find((opt) => opt.value === value)
}

const getSelectedOptions = <T,>(
  value: T[] | undefined | null,
  options: readonly SelectOptions<T>[],
): SelectOption<T>[] | undefined => {
  if (value === undefined) {
    return undefined
  }
  return flattenSelectOptions(options).filter((opt) =>
    value?.includes(opt.value),
  )
}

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
    ? Array.isArray(value) && (value as Value[]).length > 0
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
          return <span className={styles['placeholder']}>{placeholder}</span>
        }
        const selectedOptions = getSelectedOptions(
          (val || defaultValue) as Value[],
          options as readonly SelectOptions<Value>[],
        )
        return selectedOptions?.map((option) => option.label).join(', ')
      }

      const label = getSelectedOption(
        (val || defaultValue || null) as Value,
        options as readonly SelectOptions<Value>[],
      )?.label
      return val === EMPTY_STR_VALUE ? (
        <span className={styles['placeholder']}>{label || placeholder}</span>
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
      <div className={cx(styles['triggerWrapper'], triggerWrapperClassName)}>
        <BaseSelect.Trigger className={styles['trigger']} {...triggerProps}>
          <BaseSelect.Value className={styles['value']}>
            {valueRenderer}
          </BaseSelect.Value>
        </BaseSelect.Trigger>
        {showClear && (
          <IconButton
            className={styles['clearButton']}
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
          <ChevronDown className={styles['icon']} />
        </BaseSelect.Icon>
      </div>
      <BaseSelect.Portal container={portalContainer}>
        <BaseSelect.Positioner
          alignItemWithTrigger={false}
          className={styles['positioner']}
          sideOffset={8}
        >
          <BaseSelect.Popup className={styles['popup']}>
            <BaseSelect.ScrollUpArrow
              className={cx(styles['scrollArrow'], styles['scrollUpArrow'])}
            >
              <ChevronUp className={styles['iconSmall']} />
            </BaseSelect.ScrollUpArrow>
            <BaseSelect.List className={styles['list']}>
              {(options as readonly SelectOptions<Value>[]).map((option) => {
                if ('groupLabel' in option) {
                  return (
                    <BaseSelect.Group key={option.groupLabel}>
                      <BaseSelect.GroupLabel className={styles['groupLabel']}>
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
              <ChevronDown className={styles['iconSmall']} />
            </BaseSelect.ScrollDownArrow>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  )
}
