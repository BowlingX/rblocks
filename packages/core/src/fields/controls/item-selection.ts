/** The picked ids: one or none, or a list. */
export type Selection = string | string[] | null

/** The ids of a selection. */
export const selectedIds = (value: Selection) => [value ?? []].flat()

/** What every item picker takes, as a tree or a search. */
export interface ItemPickerProps {
  collection: string
  value: Selection
  multiple: boolean
  maxItems?: number
  onChange: (next: Selection) => void
  id: string
  disabled?: boolean
  readOnly?: boolean
  placeholder?: string
}
