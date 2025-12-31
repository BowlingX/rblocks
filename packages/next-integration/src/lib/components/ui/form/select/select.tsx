import * as React from 'react'
import { Select as BaseSelect } from '@base-ui-components/react/select'
import { ComponentProps, ReactNode, useCallback, useMemo } from 'react'
import ChevronUpDownIcon from '@heroicons/react/24/solid/ChevronUpDownIcon'
import CheckIcon from '@heroicons/react/24/solid/CheckIcon'
import ChevronUpIcon from '@heroicons/react/24/solid/ChevronUpIcon'
import ChevronDownIcon from '@heroicons/react/24/solid/ChevronDownIcon'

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
    className="grid min-w-[var(--anchor-width)] cursor-default grid-cols-[0.75rem_1fr] items-center gap-2 py-2 pr-4 pl-2.5 text-sm leading-4 outline-none select-none group-data-[side=none]:min-w-[calc(var(--anchor-width)+2rem)] group-data-[side=none]:pr-12 group-data-[side=none]:text-base group-data-[side=none]:leading-4 data-[highlighted]:relative data-[highlighted]:z-0 data-[highlighted]:text-gray-50 data-[highlighted]:before:absolute data-[highlighted]:before:inset-x-1 data-[highlighted]:before:inset-y-0 data-[highlighted]:before:z-[-1] data-[highlighted]:before:rounded-sm data-[highlighted]:before:bg-gray-900 data-[is-empty-option]:text-neutral-500 data-[highlighted]:data-[is-empty-option]:text-gray-300 dark:data-[highlighted]:before:bg-blue-600 dark:data-[is-empty-option]:text-neutral-400"
    value={option.value || EMPTY_STR_VALUE}
    {...(option.value === null
      ? {
          ['data-is-empty-option']: true,
        }
      : {})}
    {...rest}
  >
    <BaseSelect.ItemIndicator className="col-start-1">
      <CheckIcon className="size-4" />
    </BaseSelect.ItemIndicator>
    <BaseSelect.ItemText className="col-start-2 text-xs">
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
          return (
            <span className="text-neutral-500 dark:text-neutral-400">
              {placeholder}
            </span>
          )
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
        <span className="text-neutral-500 dark:text-neutral-400">
          {label || placeholder}
        </span>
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
      <BaseSelect.Trigger
        className="data-[focused]-outline-offset-1 flex h-8 min-w-36 cursor-pointer items-center justify-between gap-3 rounded-md border border-gray-200 bg-gray-50 pr-2 pl-2.5 text-xs text-gray-900 select-none hover:bg-gray-100 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-blue-500 active:bg-gray-100 data-[focused]:outline-2 data-[focused]:outline-blue-500 data-[popup-open]:bg-gray-100 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-600 dark:focus-visible:outline-blue-500 dark:active:bg-neutral-700 dark:data-[focused]:outline-blue-500 dark:data-[popup-open]:bg-neutral-700 [&[data-invalid]>[data-icon]]:hidden"
        {...triggerProps}
      >
        <BaseSelect.Value>{valueRenderer}</BaseSelect.Value>
        <BaseSelect.Icon data-icon className="flex">
          <ChevronUpDownIcon className="size-4" />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner
          className="z-10 outline-none"
          sideOffset={8}
          alignItemWithTrigger={false}
        >
          <BaseSelect.ScrollUpArrow className="top-0 z-[1] flex h-6 w-full cursor-default items-center justify-center rounded-t-md bg-[canvas] text-center text-xs before:absolute before:top-[-100%] before:left-0 before:h-full before:w-full before:content-[''] data-[direction=down]:bottom-0 data-[direction=down]:before:bottom-[-100%] dark:border-t-1 dark:border-r-1 dark:border-l-1 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
            <ChevronUpIcon className="size-4" />
          </BaseSelect.ScrollUpArrow>
          <BaseSelect.Popup className="group [max-height:var(--available-height)] origin-[var(--transform-origin)] overflow-y-auto rounded-md bg-[canvas] py-1 text-gray-900 shadow-lg shadow-gray-200 outline-1 outline-gray-200 transition-[transform,scale,opacity] data-[ending-style]:scale-90 data-[ending-style]:opacity-0 data-[side=none]:data-[ending-style]:transition-none data-[starting-style]:scale-90 data-[starting-style]:opacity-0 data-[side=none]:data-[starting-style]:scale-100 data-[side=none]:data-[starting-style]:opacity-100 data-[side=none]:data-[starting-style]:transition-none dark:bg-neutral-800 dark:text-neutral-300 dark:shadow-none dark:-outline-offset-1 dark:outline-neutral-700">
            {options.map((option) => {
              if ('groupLabel' in option) {
                return (
                  <BaseSelect.Group key={option.groupLabel}>
                    <BaseSelect.GroupLabel className="flex h-8 min-w-[var(--anchor-width)] items-center pr-4 pl-2.5 text-xs text-neutral-500">
                      {option.groupLabel}
                    </BaseSelect.GroupLabel>
                    {option.options.map((option) => (
                      <OptionItem option={option} key={String(option.value)} />
                    ))}
                  </BaseSelect.Group>
                )
              }
              return <OptionItem option={option} key={String(option.value)} />
            })}
          </BaseSelect.Popup>
          <BaseSelect.ScrollDownArrow className="bottom-0 z-[1] flex h-6 w-full cursor-default items-center justify-center rounded-b-md bg-[canvas] text-center text-xs before:absolute before:top-[-100%] before:left-0 before:h-full before:w-full before:content-[''] data-[direction=down]:bottom-0 data-[direction=down]:before:bottom-[-100%] dark:border-r-1 dark:border-b-1 dark:border-l-1 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
            <ChevronDownIcon className="size-4" />
          </BaseSelect.ScrollDownArrow>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  )
}
