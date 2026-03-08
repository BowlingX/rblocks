import { Select as BaseSelect } from '@base-ui/react/select'
import { Check, ChevronDown, ChevronUp, X } from 'lucide-react'
import type * as React from 'react'
import {
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
  useCallback,
} from 'react'
import { IconButton } from '#ui/icon-button'
import { usePortalContainer } from '#ui/theme'

import styles from './styles.module.css'

type Option<Value> = {
  readonly value: Value
  readonly label: ReactNode
}

type OptionGroup<Value> = {
  readonly groupLabel: string
  readonly options: readonly Option<Value>[]
}

type Options<Value> = Option<Value> | OptionGroup<Value>

type ExtractValue<T> =
  T extends Option<infer V> ? V : T extends OptionGroup<infer V> ? V : never

interface Props<
  TOption extends Options<unknown>,
  Multiple extends boolean | undefined = false,
  Value = ExtractValue<TOption>,
> extends Omit<
    React.ComponentProps<typeof BaseSelect.Root<Value, Multiple>>,
    'value' | 'defaultValue'
  > {
  placeholder?: string
  options: readonly TOption[]
  triggerProps?: ComponentProps<typeof BaseSelect.Trigger>
  value?: Multiple extends true ? Value[] : Value | null
  defaultValue?: Multiple extends true ? Value[] : Value
  /** Show a clear button when the select has a value */
  clearable?: boolean
  /** Callback when clear button is clicked */
  onClear?: () => void
}

type OptionItemProps<Value> = ComponentProps<typeof BaseSelect.Item> & {
  option: Option<Value>
}

const EMPTY_STR_VALUE = ''

const OptionItem = <Value,>({ option, ...rest }: OptionItemProps<Value>) => (
  <BaseSelect.Item
    className={styles.item}
    value={option.value || EMPTY_STR_VALUE}
    {...(option.value === null
      ? {
          'data-is-empty-option': true,
        }
      : {})}
    {...rest}
  >
    <BaseSelect.ItemIndicator className={styles.itemIndicator}>
      <Check className={styles.iconSmall} />
    </BaseSelect.ItemIndicator>
    <BaseSelect.ItemText className={styles.itemText}>
      {option.label}
    </BaseSelect.ItemText>
  </BaseSelect.Item>
)

const getSelectedOption = <T,>(
  value: T | undefined | null,
  options: readonly Options<T>[],
): Option<T> | undefined => {
  if (typeof value === 'undefined') {
    return undefined
  }
  return options.find((option) => {
    if ('groupLabel' in option) {
      return getSelectedOption(value, option.options)
    }
    if (value === option.value) {
      return option
    }
    return false
  }) as Option<T> | undefined
}

const getSelectedOptions = <T,>(
  value: T[] | undefined | null,
  options: readonly Options<T>[],
): Option<T>[] | undefined => {
  if (typeof value === 'undefined') {
    return undefined
  }
  return options.filter((option) => {
    if ('groupLabel' in option) {
      return getSelectedOptions(value, option.options)
    }
    if (value?.includes(option.value)) {
      return option
    }
    return false
  }) as Option<T>[] | undefined
}

const emptyMultipleValue = [] as const

export function Select<
  TOption extends Options<unknown>,
  Multiple extends boolean | undefined = false,
  Value extends ExtractValue<TOption> = ExtractValue<TOption>,
>({
  options,
  placeholder,
  value,
  defaultValue,
  triggerProps,
  multiple,
  clearable,
  onClear,
  ...rest
}: Props<TOption, Multiple, Value>) {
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
          return <span className={styles.placeholder}>{placeholder}</span>
        }
        const selectedOptions = getSelectedOptions(
          (val || defaultValue) as Value[],
          options as readonly Options<Value>[],
        )
        return selectedOptions?.map((option) => option.label).join(', ')
      }

      const label = getSelectedOption(
        (val || defaultValue || null) as Value,
        options as readonly Options<Value>[],
      )?.label
      return val === EMPTY_STR_VALUE ? (
        <span className={styles.placeholder}>{label || placeholder}</span>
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
      {...rest}
    >
      <div className={styles.triggerWrapper}>
        <BaseSelect.Trigger className={styles.trigger} {...triggerProps}>
          <BaseSelect.Value className={styles.value}>
            {valueRenderer}
          </BaseSelect.Value>
        </BaseSelect.Trigger>
        {showClear && (
          <IconButton
            className={styles.clearButton}
            aria-label="Clear"
            tabIndex={-1}
            variant="muted"
            size="sm"
            onClick={handleClear}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <X />
          </IconButton>
        )}
        <BaseSelect.Icon className={styles.triggerIcon}>
          <ChevronDown className={styles.icon} />
        </BaseSelect.Icon>
      </div>
      <BaseSelect.Portal container={portalContainer}>
        <BaseSelect.Positioner
          alignItemWithTrigger={false}
          className={styles.positioner}
          sideOffset={8}
        >
          <BaseSelect.Popup className={styles.popup}>
            <BaseSelect.ScrollUpArrow
              className={`${styles.scrollArrow} ${styles.scrollUpArrow}`}
            >
              <ChevronUp className={styles.iconSmall} />
            </BaseSelect.ScrollUpArrow>
            <BaseSelect.List className={styles.list}>
              {(options as readonly Options<Value>[]).map((option) => {
                if ('groupLabel' in option) {
                  return (
                    <BaseSelect.Group key={option.groupLabel}>
                      <BaseSelect.GroupLabel className={styles.groupLabel}>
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
              className={`${styles.scrollArrow} ${styles.scrollDownArrow}`}
            >
              <ChevronDown className={styles.iconSmall} />
            </BaseSelect.ScrollDownArrow>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  )
}
