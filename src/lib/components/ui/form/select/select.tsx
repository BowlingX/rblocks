import * as React from 'react'
import { Select as BaseSelect } from '@base-ui-components/react/select'
import { ComponentProps, ReactNode } from 'react'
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

interface Props<Value>
  extends React.ComponentProps<typeof BaseSelect.Root<Value>> {
  placeholder?: string
  options: Options<Value>[]
}

type OptionItemProps<Value> = ComponentProps<typeof BaseSelect.Item> & {
  option: Option<Value>
}

const OptionItem = <Value,>({ option, ...rest }: OptionItemProps<Value>) => (
  <BaseSelect.Item
    className="grid min-w-[var(--anchor-width)] cursor-default grid-cols-[0.75rem_1fr] items-center gap-2 py-2 pr-4 pl-2.5 text-sm leading-4 outline-none select-none group-data-[side=none]:min-w-[calc(var(--anchor-width)+2rem)] group-data-[side=none]:pr-12 group-data-[side=none]:text-base group-data-[side=none]:leading-4 data-[highlighted]:relative data-[highlighted]:z-0 data-[highlighted]:text-gray-50 data-[highlighted]:before:absolute data-[highlighted]:before:inset-x-1 data-[highlighted]:before:inset-y-0 data-[highlighted]:before:z-[-1] data-[highlighted]:before:rounded-sm data-[highlighted]:before:bg-gray-900 data-[is-empty-option]:text-neutral-500 data-[highlighted]:data-[is-empty-option]:text-gray-300 dark:data-[highlighted]:before:bg-blue-600 dark:data-[is-empty-option]:text-neutral-400"
    value={option.value}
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

export default function Select<Value>({
  options,
  placeholder,
  ...rest
}: Props<Value>) {
  return (
    <BaseSelect.Root {...rest}>
      <BaseSelect.Trigger className="flex h-8 min-w-36 cursor-pointer items-center justify-between gap-3 rounded-md border border-gray-200 bg-gray-50 pr-2 pl-2.5 text-xs text-gray-900 select-none hover:bg-gray-100 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-blue-500 active:bg-gray-100 data-[popup-open]:bg-gray-100 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-600 dark:focus-visible:outline-blue-500 dark:active:bg-neutral-700 dark:data-[popup-open]:bg-neutral-700">
        <BaseSelect.Value placeholder={placeholder}>
          {(label, value) =>
            value === null ? (
              <span className="text-neutral-500 dark:text-neutral-400">
                {label}
              </span>
            ) : (
              <>{label}</>
            )
          }
        </BaseSelect.Value>
        <BaseSelect.Icon className="flex">
          <ChevronUpDownIcon className="size-4" />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner className="outline-none" sideOffset={8}>
          <BaseSelect.ScrollUpArrow className="top-0 z-[1] flex h-6 w-full cursor-default items-center justify-center rounded-md bg-[canvas] text-center text-xs before:absolute before:top-[-100%] before:left-0 before:h-full before:w-full before:content-[''] data-[direction=down]:bottom-0 data-[direction=down]:before:bottom-[-100%] dark:bg-neutral-800 dark:text-neutral-300">
            <ChevronUpIcon className="size-4" />
          </BaseSelect.ScrollUpArrow>
          <BaseSelect.Popup className="group [max-height:var(--available-height)] origin-[var(--transform-origin)] overflow-y-auto rounded-md bg-[canvas] py-1 text-gray-900 shadow-lg shadow-gray-200 outline outline-1 outline-gray-200 transition-[transform,scale,opacity] data-[ending-style]:scale-90 data-[ending-style]:scale-100 data-[ending-style]:opacity-0 data-[ending-style]:opacity-100 data-[ending-style]:transition-none data-[starting-style]:scale-90 data-[starting-style]:opacity-0 data-[side=none]:data-[starting-style]:scale-100 data-[side=none]:data-[starting-style]:opacity-100 data-[side=none]:data-[starting-style]:transition-none dark:bg-neutral-800 dark:text-neutral-300 dark:shadow-none dark:-outline-offset-1 dark:outline-neutral-700">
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
          <BaseSelect.ScrollDownArrow className="bottom-0 z-[1] flex h-6 w-full cursor-default items-center justify-center rounded-md bg-[canvas] text-center text-xs before:absolute before:top-[-100%] before:left-0 before:h-full before:w-full before:content-[''] data-[direction=down]:bottom-0 data-[direction=down]:before:bottom-[-100%] dark:bg-neutral-800 dark:text-neutral-300">
            <ChevronDownIcon className="size-4" />
          </BaseSelect.ScrollDownArrow>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  )
}
