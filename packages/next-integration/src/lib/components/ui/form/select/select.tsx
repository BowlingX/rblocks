import * as React from 'react'
import { Select as BaseSelect } from '@base-ui/react/select'
import { ComponentProps, ReactNode, useCallback } from 'react'
import ChevronUpDownIcon from '@heroicons/react/24/solid/ChevronUpDownIcon'
import CheckIcon from '@heroicons/react/24/solid/CheckIcon'
import ChevronUpIcon from '@heroicons/react/24/solid/ChevronUpIcon'
import ChevronDownIcon from '@heroicons/react/24/solid/ChevronDownIcon'
import styles from './styles.module.css'

type Option<Value> = {
  value: Value
  label: ReactNode
}

type Options<Value> =
  | Option<Value>
  | {
      groupLabel: string
      options: Option<Value>[]
    }

interface Props<Value, Multiple extends boolean | undefined = false>
  extends React.ComponentProps<typeof BaseSelect.Root<Value, Multiple>> {
  placeholder?: string
  options: Options<Value>[]
  triggerProps?: ComponentProps<typeof BaseSelect.Trigger>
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
          ['data-is-empty-option']: true,
        }
      : {})}
    {...rest}
  >
    <BaseSelect.ItemIndicator className={styles.itemIndicator}>
      <CheckIcon className={styles.iconSmall} />
    </BaseSelect.ItemIndicator>
    <BaseSelect.ItemText className={styles.itemText}>
      {option.label}
    </BaseSelect.ItemText>
  </BaseSelect.Item>
)

const getSelectedOption = <T,>(
  value: T | undefined | null,
  options: Options<T>[],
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
  }) as Option<T> | undefined
}

const getSelectedOptions = <T,>(
  value: T[] | undefined | null,
  options: Options<T>[],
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
  }) as Option<T>[] | undefined
}

const emptyMultipleValue = [] as const

export default function Select<
  Value,
  Multiple extends boolean | undefined = false,
>({
  options,
  placeholder,
  value,
  defaultValue,
  triggerProps,
  multiple,
  ...rest
}: Props<Value, Multiple>) {
  const valueRenderer = useCallback(
    (value: Value) => {
      if (multiple) {
        if ((value as Value[])?.length === 0) {
          return <span className={styles.placeholder}>{placeholder}</span>
        }
        const selectedOptions = getSelectedOptions(
          (value || defaultValue) as Value[],
          options,
        )
        return selectedOptions?.map((option) => option.label).join(', ')
      }

      const label = getSelectedOption(
        (value || defaultValue || null) as Value,
        options,
      )?.label
      return value === EMPTY_STR_VALUE ? (
        <span className={styles.placeholder}>{label || placeholder}</span>
      ) : (
        <>{label}</>
      )
    },
    [multiple, defaultValue, options, placeholder],
  )

  return (
    <BaseSelect.Root
      value={
        value === null
          ? ((multiple
              ? emptyMultipleValue
              : (EMPTY_STR_VALUE as Value)) as typeof value)
          : value
      }
      defaultValue={
        defaultValue ??
        ((multiple ? emptyMultipleValue : EMPTY_STR_VALUE) as typeof value)
      }
      multiple={multiple}
      {...rest}
    >
      <BaseSelect.Trigger className={styles.trigger} {...triggerProps}>
        <BaseSelect.Value>{valueRenderer}</BaseSelect.Value>
        <BaseSelect.Icon className={styles.triggerIcon}>
          <ChevronUpDownIcon className={styles.icon} />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner
          alignItemWithTrigger={false}
          className={styles.positioner}
          sideOffset={8}
        >
          <BaseSelect.Popup className={styles.popup}>
            <BaseSelect.ScrollUpArrow
              className={`${styles.scrollArrow} ${styles.scrollUpArrow}`}
            >
              <ChevronUpIcon className={styles.iconSmall} />
            </BaseSelect.ScrollUpArrow>
            <BaseSelect.List className={styles.list}>
              {options.map((option) => {
                if ('groupLabel' in option) {
                  return (
                    <BaseSelect.Group key={option.groupLabel}>
                      <BaseSelect.GroupLabel className={styles.groupLabel}>
                        {option.groupLabel}
                      </BaseSelect.GroupLabel>
                      {option.options.map((option) => (
                        <OptionItem
                          option={option}
                          key={String(option.value)}
                        />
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
              <ChevronDownIcon className={styles.iconSmall} />
            </BaseSelect.ScrollDownArrow>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  )
}
