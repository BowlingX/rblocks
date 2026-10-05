import type { ReactNode } from 'react'

export type Option<Value, Label = ReactNode> = {
  readonly value: Value
  readonly label: Label
  /** Secondary line rendered under the label in list popups, never in the trigger. */
  readonly description?: ReactNode
  /** Thumbnail URL rendered at the start of combobox list items, never in the trigger. */
  readonly image?: string
  readonly disabled?: boolean
}

export type OptionGroup<Value, Label = ReactNode> = {
  readonly groupLabel: string
  readonly options: readonly Option<Value, Label>[]
}

export type Options<Value, Label = ReactNode> =
  | Option<Value, Label>
  | OptionGroup<Value, Label>

export type ExtractOptionValue<T> =
  T extends Option<infer V, infer _Label>
    ? V
    : T extends OptionGroup<infer V, infer _Label>
      ? V
      : never

export function isOptionGroup<Value, Label>(
  option: Options<Value, Label>,
): option is OptionGroup<Value, Label> {
  return 'groupLabel' in option
}

export function flattenOptions<Value, Label>(
  options: readonly Options<Value, Label>[],
) {
  const result: Option<Value, Label>[] = []
  for (const option of options) {
    if (isOptionGroup(option)) {
      result.push(...option.options)
    } else {
      result.push(option)
    }
  }
  return result
}

export function findOptionByValue<Value, Label>(
  value: Value,
  options: readonly Options<Value, Label>[],
) {
  return flattenOptions(options).find((option) => option.value === value)
}

export function findOptionsByValues<Value, Label>(
  values: readonly Value[],
  options: readonly Options<Value, Label>[],
) {
  const flat = flattenOptions(options)
  return values
    .map((value) => flat.find((option) => option.value === value))
    .filter((option): option is Option<Value, Label> => option != null)
}
